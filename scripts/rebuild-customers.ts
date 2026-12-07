/* Rebuilds the customer list from the orders: one customer per email + phone number, with the
 * name/company from their latest order, every delivery address they used, their order count and
 * dates. Orders are re-linked to the rebuilt customers. Safe to run again.
 *
 *   npx tsx scripts/rebuild-customers.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
config({ quiet: true });

import mongoose from "mongoose";

const phoneKeyOf = (p: string | undefined | null) => (p ?? "").replace(/\D/g, "");

type OrderDoc = {
  _id: mongoose.Types.ObjectId;
  orderNumber: string;
  contact: { name: string; email: string; phone: string; company?: string };
  shippingAddress?: Record<string, string>;
  createdAt: Date;
};

async function main() {
  await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/cards-ecommerce");
  const db = mongoose.connection.db!;
  const customers = db.collection("customers");

  // Customers used to be unique by email alone; that index would block separate customers.
  const indexes = await customers.indexes().catch(() => []);
  if (indexes.some((i) => i.name === "email_1")) {
    await customers.dropIndex("email_1");
    console.log("- removed the old email-only index");
  }

  const orders = await db.collection<OrderDoc>("orders").find({}).sort({ createdAt: 1 }).toArray();
  const groups = new Map<string, OrderDoc[]>();
  for (const o of orders) {
    const key = `${(o.contact?.email ?? "").toLowerCase().trim()}|${phoneKeyOf(o.contact?.phone)}`;
    groups.set(key, [...(groups.get(key) ?? []), o]);
  }

  await customers.deleteMany({});
  for (const [key, list] of groups) {
    const [email, phoneKey] = key.split("|");
    const latest = list[list.length - 1];
    const seen = new Set<string>();
    const addresses = list
      .map((o) => o.shippingAddress)
      .filter((a): a is Record<string, string> => !!a)
      .filter((a) => {
        const k = `${a.line1}|${a.city}`.toLowerCase();
        return seen.has(k) ? false : (seen.add(k), true);
      })
      .map(({ line1, line2, city, emirate, country, postalCode }) => ({ line1, line2, city, emirate, country, postalCode }));
    const { insertedId } = await customers.insertOne({
      name: latest.contact.name,
      email,
      phone: latest.contact.phone ?? "",
      phoneKey,
      company: latest.contact.company ?? "",
      addresses,
      orderCount: list.length,
      lastOrderAt: latest.createdAt,
      createdAt: list[0].createdAt,
      updatedAt: new Date(),
    });
    await db.collection("orders").updateMany({ _id: { $in: list.map((o) => o._id) } }, { $set: { customer: insertedId } });
    console.log(`- ${latest.contact.name} <${email}> ${latest.contact.phone}: ${list.length} order(s)`);
  }

  await customers.createIndex({ email: 1, phoneKey: 1 }, { unique: true });
  console.log(`\n${groups.size} customer(s) from ${orders.length} order(s). Done ✔`);
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
