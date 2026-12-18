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

import { eq, isNotNull } from "drizzle-orm";
import { closeDb, db } from "../src/lib/db";
import { banners, categories, faqs, featuredItems, pages, products, promotions, siteSettings } from "../src/db/schema";
import { round4, roundMoney, startingPrice } from "../src/lib/pricing";
import type { OptionGroup } from "../src/types";

const [FROM, TO, RATE_RAW] = process.argv.slice(2);
const RATE = Number(RATE_RAW);
const DRY = process.argv.includes("--dry");

async function main() {
  if (!FROM || !TO || !(RATE > 0)) throw new Error("Usage: tsx scripts/convert-currency.ts FROM TO RATE [--dry]");
  const [row] = await db.select().from(siteSettings).where(eq(siteSettings.key, "main")).limit(1);
  if (!row) throw new Error("No site settings found.");
  const settings = row.data as { currency?: string; shipping?: Record<string, number> };
  if (settings.currency !== FROM) throw new Error(`Store currency is ${settings.currency}, not ${FROM}. Nothing changed.`);

  const money = <T,>(n: T) => (typeof n === "number" ? roundMoney(n * RATE) : n) as T;
  const unit = <T,>(n: T) => (typeof n === "number" ? round4(n * RATE) : n) as T;

  // Products
  const list = await db.select().from(products);
  let sample = "";
  for (const p of list) {
    const pricing = { ...p.pricing, basePrice: unit(p.pricing.basePrice), setupFee: money(p.pricing.setupFee), designFee: money(p.pricing.designFee) };
    const options: OptionGroup[] = (p.options ?? []).map((g) => ({
      ...g,
      choices: (g.choices ?? []).map((c) => ({
        ...c,
        priceModifier: c.modifierType === "percent" ? c.priceModifier : c.modifierType === "flat" ? money(c.priceModifier) : unit(c.priceModifier),
      })),
    }));
    const from = startingPrice(pricing, options);
    if (!sample) sample = `${p.name}: from ${FROM} ${p.startingPrice} → ${TO} ${from}`;
    if (!DRY) await db.update(products).set({ pricing, options, startingPrice: from }).where(eq(products.id, p.id));
  }
  console.log(`- products: ${list.length} converted (e.g. ${sample})`);

  // Featured strip tiles with their own price
  const tiles = await db.select().from(featuredItems).where(isNotNull(featuredItems.price));
  for (const t of tiles) if (!DRY) await db.update(featuredItems).set({ price: money(t.price) }).where(eq(featuredItems.id, t.id));
  console.log(`- featured strip tiles with a price: ${tiles.length} converted`);

  // Settings: currency label and shipping
  const s = settings.shipping ?? {};
  const shipping = { ...s, standardCharge: money(s.standardCharge), expressCharge: money(s.expressCharge), freeThreshold: money(s.freeThreshold) };
  console.log(`- shipping: standard ${s.standardCharge}→${shipping.standardCharge}, express ${s.expressCharge}→${shipping.expressCharge}, free over ${s.freeThreshold}→${shipping.freeThreshold}`);
  if (!DRY) await db.update(siteSettings).set({ data: { ...row.data, currency: TO, shipping } }).where(eq(siteSettings.key, "main"));
  console.log(`- currency: ${FROM} → ${TO}`);

  // Free text that still mentions the old currency (edit these by hand in the admin).
  const tables = { site_settings: siteSettings, banners, promotions, featured_items: featuredItems, products, categories, pages, faqs };
  for (const [name, table] of Object.entries(tables)) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const docs: any[] = await db.select().from(table as typeof banners);
    const hits = docs.filter((d) => JSON.stringify(d).includes(FROM)).map((d) => d.title || d.name || d.key || d.id);
    if (hits.length) console.log(`  ! "${FROM}" still appears in ${name}: ${hits.slice(0, 8).join(", ")}`);
  }

  console.log(DRY ? "\nDry run: nothing was saved." : "\nDone ✔");
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(closeDb);
