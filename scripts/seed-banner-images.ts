/* Gives the homepage hero banners their photos from public/images/banners, matched by the
 * banner's illustration type. Only fills banners that have no image yet, so photos uploaded in
 * the admin are never overwritten.
 *
 *   npm run seed:banners
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import mongoose from "mongoose";
import { Banner } from "../src/models";

const IMAGES: Record<string, string> = {
  cards: "/images/banners/cards.jpg",
  apparel: "/images/banners/tshirts.jpg",
  packaging: "/images/banners/packaging.jpg",
  signage: "/images/banners/signage.jpg",
};

export async function seedBannerImages() {
  let n = 0;
  for (const [illustration, image] of Object.entries(IMAGES)) {
    const r = await Banner.updateMany({ illustration, $or: [{ image: "" }, { image: null }, { image: { $exists: false } }] }, { $set: { image } });
    n += r.modifiedCount;
  }
  console.log(`Banner photos: updated ${n} banner(s).`);
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/seed-banner-images.ts")) {
  (async () => {
    await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/cards-ecommerce");
    await seedBannerImages();
    await mongoose.disconnect();
  })().catch(async (e) => {
    console.error(e);
    await mongoose.disconnect();
    process.exit(1);
  });
}
