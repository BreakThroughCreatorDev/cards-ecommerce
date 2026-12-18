/* Attaches the bundled photos in public/images/products (plus a few shared ones) to products and
 * main categories. Only fills products/categories that have no image yet, so anything uploaded in
 * the admin is never overwritten. Safe to re-run.
 *
 *   npm run seed:images
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import fs from "fs";
import path from "path";
import { and, eq, isNull } from "drizzle-orm";
import { closeDb, db } from "../src/lib/db";
import { categories, products } from "../src/db/schema";

const PUBLIC = path.resolve(process.cwd(), "public");

/** Photos that already exist elsewhere in /public, used when there's no products/<slug>.jpg. */
const SHARED: Record<string, string[]> = {
  "business-cards": ["/images/featured/business-cards.jpg", "/images/banners/cards.jpg"],
  "printed-mugs": ["/images/featured/mug.jpg"],
  "paper-bags": ["/images/featured/paper-bag.jpg"],
  "t-shirts": ["/images/banners/tshirts.jpg"],
  "customized-boxes": ["/images/banners/packaging.jpg"],
  "led-light-boards": ["/images/banners/signage.jpg"],
  stickers: ["/images/featured/stickers.svg"],
  caps: ["/images/featured/cap.svg"],
};

/** Main category -> products whose photo represents it (first one with a photo wins). */
const CATEGORY_COVER: Record<string, string[]> = {
  "stationery-printing": ["business-cards", "letterheads"],
  apparels: ["t-shirts", "caps"],
  packaging: ["customized-boxes", "paper-bags"],
  "corporate-gifts": ["printed-mugs", "corporate-mugs", "water-bottles"],
  "marketing-materials": ["roll-ups", "posters", "brochures"],
  signages: ["led-light-boards", "wall-mounted-signages"],
  giveaways: ["scratch-coupons", "keychains", "loyalty-cards"],
  mementos: ["crystal-awards", "custom-shape-awards"],
};

function imagesFor(slug: string): string[] {
  const own = `/images/products/${slug}.jpg`;
  const shared = SHARED[slug] ?? [];
  const list = fs.existsSync(path.join(PUBLIC, own)) ? [own, ...shared.filter((s) => !s.endsWith(".svg"))] : shared;
  return list.filter((p) => fs.existsSync(path.join(PUBLIC, p)));
}

export async function seedProductImages() {
  const rows = await db.select({ id: products.id, slug: products.slug, images: products.images }).from(products);
  let filled = 0;
  const missing: string[] = [];
  for (const p of rows) {
    if (p.images?.length) continue;
    const imgs = imagesFor(p.slug);
    if (!imgs.length) { missing.push(p.slug); continue; }
    await db.update(products).set({ images: imgs }).where(eq(products.id, p.id));
    filled++;
  }
  console.log(`Product photos: filled ${filled} product(s).${missing.length ? ` No photo yet: ${missing.join(", ")}` : ""}`);

  let cats = 0;
  for (const [slug, candidates] of Object.entries(CATEGORY_COVER)) {
    const cover = candidates.map((s) => imagesFor(s)[0]).find(Boolean);
    if (!cover) continue;
    const r = await db
      .update(categories)
      .set({ image: cover })
      .where(and(eq(categories.slug, slug), isNull(categories.parent), eq(categories.image, "")))
      .returning({ id: categories.id });
    cats += r.length;
  }
  console.log(`Category covers: filled ${cats} categor${cats === 1 ? "y" : "ies"}.`);
}

if (process.argv[1]?.replace(/\\/g, "/").match(/scripts\/seed-product-images\.[jt]s$/)) {
  seedProductImages()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(closeDb);
}
