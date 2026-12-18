/* Seeds the homepage "Featured Products" strip with five tiles using the photos in
 * public/images/featured. Only runs when no tiles exist yet, so admin edits are never overwritten.
 *
 *   npm run seed:featured
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { count, eq, inArray } from "drizzle-orm";
import { closeDb, db } from "../src/lib/db";
import { featuredItems, products, siteSettings } from "../src/db/schema";
import { saveSettings } from "../src/core/settings";

const TILES = [
  { slug: "business-cards", image: "/images/featured/business-cards.jpg", subtitle: "Matte · Gloss · UV", badge: "Bestseller" },
  { slug: "printed-mugs", image: "/images/featured/mug.jpg", subtitle: "Corporate Gifts", badge: "" },
  { slug: "paper-bags", image: "/images/featured/paper-bag.jpg", subtitle: "Packaging", badge: "New" },
  { slug: "stickers", image: "/images/featured/stickers.svg", subtitle: "Stationery", badge: "" },
  { slug: "caps", image: "/images/featured/cap.svg", subtitle: "Apparels", badge: "" },
];

export async function seedFeatured() {
  if ((await db.select({ n: count() }).from(featuredItems))[0].n > 0) {
    console.log("Featured strip already has tiles — skipped.");
    return;
  }
  const rows = await db
    .select({ id: products.id, slug: products.slug })
    .from(products)
    .where(inArray(products.slug, TILES.map((t) => t.slug)));
  const bySlug = new Map(rows.map((p) => [p.slug, p.id]));
  const docs = TILES.flatMap((t, order) => {
    const product = bySlug.get(t.slug);
    if (!product) {
      console.warn(`  product "${t.slug}" not found — tile skipped`);
      return [];
    }
    return [{ product, image: t.image, subtitle: t.subtitle, badge: t.badge, order, isActive: true }];
  });
  if (docs.length) await db.insert(featuredItems).values(docs);
  console.log(`Featured strip: created ${docs.length} tiles.`);

  // Give the strip its intro card, unless one was already saved.
  const [settings] = await db.select({ data: siteSettings.data }).from(siteSettings).where(eq(siteSettings.key, "main")).limit(1);
  if (settings && settings.data.featuredStrip?.title === undefined) {
    await saveSettings({
      featuredStrip: {
        enabled: true,
        title: "Featured Products",
        subtitle: "Our most-ordered items this month, ready for your design.",
        ctaLabel: "View all",
        ctaLink: "/products?featured=1",
      },
    });
  }
}

// Run directly (npm run seed:featured); also imported by seed.ts.
if (process.argv[1]?.replace(/\\/g, "/").match(/scripts\/seed-featured\.[jt]s$/)) {
  seedFeatured()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(closeDb);
}
