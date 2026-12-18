/* Gives the homepage hero banners their photos from public/images/banners, matched by the
 * banner's illustration type. Only fills banners that have no image yet, so photos uploaded in
 * the admin are never overwritten.
 *
 *   npm run seed:banners
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { and, eq } from "drizzle-orm";
import { closeDb, db } from "../src/lib/db";
import { banners } from "../src/db/schema";

const IMAGES: Record<string, string> = {
  cards: "/images/banners/cards.jpg",
  apparel: "/images/banners/tshirts.jpg",
  packaging: "/images/banners/packaging.jpg",
  signage: "/images/banners/signage.jpg",
};

export async function seedBannerImages() {
  let n = 0;
  for (const [illustration, image] of Object.entries(IMAGES)) {
    const rows = await db
      .update(banners)
      .set({ image })
      .where(and(eq(banners.illustration, illustration as "cards"), eq(banners.image, "")))
      .returning({ id: banners.id });
    n += rows.length;
  }
  console.log(`Banner photos: updated ${n} banner(s).`);
}

if (process.argv[1]?.replace(/\\/g, "/").match(/scripts\/seed-banner-images\.[jt]s$/)) {
  seedBannerImages()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(closeDb);
}
