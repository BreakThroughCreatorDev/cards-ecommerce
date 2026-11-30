/* Seeds the homepage "Featured Products" strip with five tiles using the photos in
 * public/images/featured. Only runs when no tiles exist yet, so admin edits are never overwritten.
 *
 *   npm run seed:featured
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import mongoose from "mongoose";
import { FeaturedItem, Product, SiteSettings } from "../src/models";

const TILES = [
  { slug: "business-cards", image: "/images/featured/business-cards.jpg", subtitle: "Matte · Gloss · UV", badge: "Bestseller" },
  { slug: "printed-mugs", image: "/images/featured/mug.jpg", subtitle: "Corporate Gifts", badge: "" },
  { slug: "paper-bags", image: "/images/featured/paper-bag.jpg", subtitle: "Packaging", badge: "New" },
  { slug: "stickers", image: "/images/featured/stickers.svg", subtitle: "Stationery", badge: "" },
  { slug: "caps", image: "/images/featured/cap.svg", subtitle: "Apparels", badge: "" },
];

export async function seedFeatured() {
  if ((await FeaturedItem.countDocuments()) > 0) {
    console.log("Featured strip already has tiles — skipped.");
    return;
  }
  const products = await Product.find({ slug: { $in: TILES.map((t) => t.slug) } }).select("slug").lean<{ _id: mongoose.Types.ObjectId; slug: string }[]>();
  const bySlug = new Map(products.map((p) => [p.slug, p._id]));
  const docs = TILES.flatMap((t, order) => {
    const product = bySlug.get(t.slug);
    if (!product) {
      console.warn(`  product "${t.slug}" not found — tile skipped`);
      return [];
    }
    return [{ product, image: t.image, subtitle: t.subtitle, badge: t.badge, order, isActive: true }];
  });
  if (docs.length) await FeaturedItem.insertMany(docs);
  console.log(`Featured strip: created ${docs.length} tiles.`);

  await SiteSettings.updateOne(
    { key: "main", "featuredStrip.title": { $exists: false } },
    {
      $set: {
        featuredStrip: {
          enabled: true,
          title: "Featured Products",
          subtitle: "Our most-ordered items this month, ready for your design.",
          ctaLabel: "View all",
          ctaLink: "/products?featured=1",
        },
      },
    }
  );
}

// Run directly (npm run seed:featured); also imported by seed.ts.
if (process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/seed-featured.ts")) {
  (async () => {
    const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/cards-ecommerce";
    await mongoose.connect(uri);
    await seedFeatured();
    await mongoose.disconnect();
  })().catch(async (e) => {
    console.error(e);
    await mongoose.disconnect();
    process.exit(1);
  });
}
