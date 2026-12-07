/* Converts the shop's stored prices from one currency to another and switches the currency label.
 *
 *   npx tsx scripts/convert-currency.ts AED OMR 0.1047 --dry   (preview)
 *   npx tsx scripts/convert-currency.ts AED OMR 0.1047         (apply)
 *
 * Converts product base prices, per-piece and flat option extras (percent extras are unchanged),
 * setup/design fees, featured-strip tile prices and shipping charges/threshold, then recomputes each
 * product's "from" price. Past orders keep the currency they were placed in.
 * Refuses to run unless the store's current currency is FROM, so it cannot be applied twice.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
config({ quiet: true });

import mongoose from "mongoose";
import { round4, roundMoney, startingPrice } from "../src/lib/pricing";

const [FROM, TO, RATE_RAW] = process.argv.slice(2);
const RATE = Number(RATE_RAW);
const DRY = process.argv.includes("--dry");

async function main() {
  if (!FROM || !TO || !(RATE > 0)) throw new Error("Usage: tsx scripts/convert-currency.ts FROM TO RATE [--dry]");
  await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/cards-ecommerce");
  const db = mongoose.connection.db!;

  const settings = await db.collection("sitesettings").findOne({ key: "main" });
  if (!settings) throw new Error("No site settings found.");
  if (settings.currency !== FROM) throw new Error(`Store currency is ${settings.currency}, not ${FROM}. Nothing changed.`);

  const money = (n: unknown) => (typeof n === "number" ? roundMoney(n * RATE) : n);
  const unit = (n: unknown) => (typeof n === "number" ? round4(n * RATE) : n);

  // Products
  const products = await db.collection("products").find({}).toArray();
  let sample = "";
  for (const p of products) {
    const pricing = { ...p.pricing, basePrice: unit(p.pricing.basePrice), setupFee: money(p.pricing.setupFee), designFee: money(p.pricing.designFee) };
    const options = (p.options ?? []).map((g: { choices?: { priceModifier?: number; modifierType?: string }[] }) => ({
      ...g,
      choices: (g.choices ?? []).map((c) => ({
        ...c,
        priceModifier: c.modifierType === "percent" ? c.priceModifier : c.modifierType === "flat" ? money(c.priceModifier) : unit(c.priceModifier),
      })),
    }));
    const from = startingPrice(pricing, options);
    if (!sample) sample = `${p.name}: from ${FROM} ${p.startingPrice} → ${TO} ${from}`;
    if (!DRY) await db.collection("products").updateOne({ _id: p._id }, { $set: { pricing, options, startingPrice: from } });
  }
  console.log(`- products: ${products.length} converted (e.g. ${sample})`);

  // Featured strip tiles with their own price
  const tiles = await db.collection("featureditems").find({ price: { $type: "number" } }).toArray();
  for (const t of tiles) if (!DRY) await db.collection("featureditems").updateOne({ _id: t._id }, { $set: { price: money(t.price) } });
  console.log(`- featured strip tiles with a price: ${tiles.length} converted`);

  // Settings: currency label and shipping
  const s = settings.shipping ?? {};
  const shipping = { ...s, standardCharge: money(s.standardCharge), expressCharge: money(s.expressCharge), freeThreshold: money(s.freeThreshold) };
  console.log(`- shipping: standard ${s.standardCharge}→${shipping.standardCharge}, express ${s.expressCharge}→${shipping.expressCharge}, free over ${s.freeThreshold}→${shipping.freeThreshold}`);
  if (!DRY) await db.collection("sitesettings").updateOne({ _id: settings._id }, { $set: { currency: TO, shipping } });
  console.log(`- currency: ${FROM} → ${TO}`);

  // Free text that still mentions the old currency (edit these by hand in the admin).
  for (const name of ["sitesettings", "banners", "promotions", "featureditems", "products", "categories", "pages", "faqs"]) {
    const docs = await db.collection(name).find({}).toArray().catch(() => []);
    const hits = docs.filter((d) => JSON.stringify(d).includes(FROM)).map((d) => d.title || d.name || d.key || String(d._id));
    if (hits.length) console.log(`  ! "${FROM}" still appears in ${name}: ${hits.slice(0, 8).join(", ")}`);
  }

  await mongoose.disconnect();
  console.log(DRY ? "\nDry run: nothing was saved." : "\nDone ✔");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
