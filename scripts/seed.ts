/* Seeds the database with the full catalog from "Page structure.pdf", default pricing,
 * homepage content, content pages and the first admin account.
 *
 *   npm run seed            → seeds only empty collections (safe to re-run)
 *   npm run seed -- --reset → wipes catalog + content first (keeps uploads/customers/enquiries/orders)
 *
 * Run `npm run db:migrate` first so the tables exist.
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import bcrypt from "bcryptjs";
import { count, eq } from "drizzle-orm";
import { closeDb, DATABASE_URL, db } from "../src/lib/db";
import {
  adminUsers,
  banners,
  categories,
  faqs,
  featuredItems,
  pages,
  products,
  promotions,
  siteSettings,
  testimonials,
} from "../src/db/schema";
import { startingPrice } from "../src/lib/pricing";
import { seedFeatured } from "./seed-featured";
import { seedBannerImages } from "./seed-banner-images";
import { seedProductImages } from "./seed-product-images";
import type { OptionChoice, OptionGroup, ProductPricing } from "../src/types";

const RESET = process.argv.includes("--reset");

// ------------------------------------------------------------------ option templates
const c = (label: string, pct = 0, extra: Partial<OptionChoice> = {}): OptionChoice => ({
  label,
  value: label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
  priceModifier: pct,
  modifierType: "percent",
  ...extra,
});
const flat = (label: string, amount: number): OptionChoice => ({ ...c(label), priceModifier: amount, modifierType: "flat" });
const group = (key: string, name: string, choices: OptionChoice[], type: OptionGroup["type"] = "select"): OptionGroup => ({
  key,
  name,
  type,
  required: true,
  choices,
});

const FINISH = group("finish", "Finish", [c("Matte"), c("Gloss"), c("UV Spot", 15)], "radio");
const PAPER = group("material", "Material", [c("300gsm Art Card"), c("350gsm Premium", 12), c("400gsm Luxury Textured", 30)]);
const SIDES = group("sides", "Printed Sides", [c("Single Sided"), c("Double Sided", 35)], "radio");
const APPAREL_SIZES = group("size", "Size", [c("S"), c("M"), c("L"), c("XL"), c("XXL", 8), c("3XL", 12)], "radio");
const APPAREL_COLORS = group(
  "color",
  "Color",
  [
    c("White", 0, { swatch: "#ffffff" }),
    c("Black", 5, { swatch: "#111827" }),
    c("Navy", 5, { swatch: "#1e3a8a" }),
    c("Red", 5, { swatch: "#dc2626" }),
    c("Grey", 5, { swatch: "#9ca3af" }),
    c("Royal Blue", 5, { swatch: "#2563eb" }),
  ],
  "color"
);
const PRINT_TYPE = group("printType", "Print Type", [
  c("DTF Print"),
  { ...c("Screen Print", -10) },
  c("Embroidery", 40),
], "radio");
const PRINT_AREA = group("printArea", "Print Area", [c("Front Only"), c("Back Only"), c("Front + Back", 45)], "radio");

type Template = "paper" | "card" | "apparel" | "drinkware" | "largeFormat" | "packaging" | "signage" | "award" | "gift" | "photo" | "book";

function optionsFor(t: Template, sizes: string[]): OptionGroup[] {
  const size = group("size", "Size", sizes.map((s, i) => c(s, i * 25)));
  switch (t) {
    case "card":
      return [size, PAPER, FINISH, SIDES];
    case "paper":
      return [size, group("material", "Material", [c("100gsm Bond"), c("120gsm Premium", 15), c("150gsm Textured", 30)]), FINISH];
    case "book":
      return [size, group("pages", "Pages / Sets", [c("50 Sets"), c("100 Sets", 80)]), group("copies", "Copies", [c("Duplicate (2-part)"), c("Triplicate (3-part)", 30)]), group("binding", "Binding", [c("Glue Bound"), c("Stitched", 10)])];
    case "apparel":
      return [APPAREL_SIZES, APPAREL_COLORS, PRINT_TYPE, PRINT_AREA];
    case "drinkware":
      return [size, group("material", "Material", [c("Ceramic"), c("Magic (colour change)", 35), c("Stainless Steel", 60)]), group("printArea", "Print Area", [c("One Side"), c("Wrap Around", 20)], "radio")];
    case "largeFormat":
      return [size, group("material", "Material", [c("Standard Flex"), c("Premium Vinyl", 25), c("Fabric", 40)]), FINISH, group("extras", "Finishing", [c("None"), flat("Eyelets / Hemming", 15)], "radio")];
    case "packaging":
      return [size, group("material", "Material", [c("Kraft"), c("White Art Board", 10), c("Rigid Premium", 45)]), FINISH];
    case "signage":
      return [size, group("material", "Material", [c("Acrylic"), c("Aluminium Composite", 15), c("Stainless Steel", 55)]), group("lighting", "Lighting", [c("Non-Lit"), c("LED Backlit", 60)], "radio"), group("installation", "Installation", [c("Self Install"), flat("Professional Installation", 250)], "radio")];
    case "award":
      return [size, group("material", "Material", [c("Acrylic"), c("Crystal", 40), c("Wood + Metal", 25)]), group("engraving", "Personalisation", [c("UV Print"), c("Laser Engraving", 15)], "radio"), group("box", "Presentation Box", [c("No Box"), flat("Gift Box", 20)], "radio")];
    case "gift":
      return [size, group("branding", "Branding", [c("1 Colour Print"), c("Full Colour Print", 20), c("Laser Engraving", 30)], "radio")];
    case "photo":
      return [size, group("material", "Material", [c("Standard"), c("Premium Matte", 20), c("Layflat Pages", 45)]), group("cover", "Cover", [c("Softcover"), c("Hardcover", 30), c("Leather", 70)], "radio")];
  }
}

interface ProductSeed {
  base: number;
  min: number;
  presets: number[];
  sizes: string[];
  days: [number, number];
  setup?: number;
}
const qtyTiersSmall = [
  { minQty: 10, discountPercent: 5 },
  { minQty: 25, discountPercent: 10 },
  { minQty: 50, discountPercent: 15 },
  { minQty: 100, discountPercent: 20 },
];
const qtyTiersLarge = [
  { minQty: 250, discountPercent: 5 },
  { minQty: 500, discountPercent: 10 },
  { minQty: 1000, discountPercent: 18 },
  { minQty: 2500, discountPercent: 25 },
];

// ------------------------------------------------------------------ catalog (from the PDF)
interface Node {
  name: string;
  icon: string;
  template?: Template;
  seed?: ProductSeed;
  children?: Node[];
}
interface Root extends Node {
  shortName: string;
  slug: string;
  tagline: string;
  color: string;
  description: string;
}

const P = (base: number, min: number, presets: number[], sizes: string[], days: [number, number] = [2, 4], setup = 0): ProductSeed => ({ base, min, presets, sizes, days, setup });
const PAPER_Q = [100, 250, 500, 1000, 2000];
const SMALL_Q = [1, 5, 10, 25, 50, 100];

const CATALOG: Root[] = [
  {
    name: "Stationery Printing", shortName: "Stationery", slug: "stationery-printing", tagline: "Cards, letterheads",
    icon: "🗂️", color: "#e8f0fe",
    description: "Professional business stationery printed on premium stocks — from business cards to NCR books.",
    children: [
      { name: "Business Cards", icon: "💳", template: "card", seed: P(0.2, 100, PAPER_Q, ["Standard 9 x 5.5 cm", "Square 6.5 x 6.5 cm", "Slim 8.5 x 4 cm"]) },
      { name: "Letterheads", icon: "📄", template: "paper", seed: P(0.45, 100, PAPER_Q, ["A4", "A5"]) },
      { name: "Notebooks", icon: "📓", template: "paper", seed: P(14, 25, [25, 50, 100, 250], ["A5", "A6", "B5"], [4, 7]) },
      { name: "Certificates", icon: "📜", template: "paper", seed: P(2.5, 10, [10, 25, 50, 100], ["A4", "A3"]) },
      { name: "Envelopes", icon: "✉️", template: "paper", seed: P(0.6, 100, PAPER_Q, ["DL", "C5", "C4"]) },
      { name: "ID Cards", icon: "🪪", template: "gift", seed: P(6, 10, [10, 25, 50, 100, 250], ["CR80 Standard"], [2, 3]) },
      { name: "Calendars", icon: "📅", template: "paper", seed: P(18, 25, [25, 50, 100, 250], ["Desk Calendar", "Wall Calendar A3", "Wall Calendar A2"], [5, 8]) },
      { name: "Diaries", icon: "📔", template: "photo", seed: P(28, 25, [25, 50, 100, 250], ["A5", "B5"], [6, 10]) },
      { name: "Custom Pens", icon: "🖊️", template: "gift", seed: P(2.2, 50, [50, 100, 250, 500, 1000], ["Plastic Ballpoint", "Metal Ballpoint"], [4, 7]) },
      { name: "Danglers", icon: "🏷️", template: "card", seed: P(1.8, 50, [50, 100, 250, 500], ["A5", "A4", "Custom Shape"]) },
      { name: "Menus", icon: "🍽️", template: "card", seed: P(3.5, 25, [25, 50, 100, 250], ["A4", "A3 Folded", "DL"]) },
      { name: "Stickers", icon: "🌟", template: "card", seed: P(0.25, 100, PAPER_Q, ["5 x 5 cm", "7.5 x 7.5 cm", "10 x 10 cm"]) },
      { name: "Tent Cards", icon: "⛺", template: "card", seed: P(2.8, 25, [25, 50, 100, 250], ["A6", "A5", "DL"]) },
      { name: "Door Hangers", icon: "🚪", template: "card", seed: P(1.4, 100, [100, 250, 500, 1000], ["Standard 9 x 25 cm"]) },
      { name: "Thank You Cards", icon: "💌", template: "card", seed: P(0.55, 100, PAPER_Q, ["A6", "A7", "Square 10 cm"]) },
      { name: "Mugs", icon: "☕", template: "drinkware", seed: P(18, 1, SMALL_Q, ["11 oz", "15 oz"], [2, 4]) },
      { name: "NCR Books", icon: "🧾", template: "book", seed: P(32, 5, [5, 10, 25, 50], ["A5", "A4"], [4, 6]) },
    ],
  },
  {
    name: "Apparels", shortName: "Apparels", slug: "apparels", tagline: "T-shirts, caps",
    icon: "👕", color: "#fde8e4",
    description: "Custom printed and embroidered apparel. Choose size, colour and DTF, screen or embroidery printing.",
    children: [
      { name: "T-Shirts", icon: "👕", template: "apparel", seed: P(22, 1, [1, 10, 25, 50, 100], [], [3, 6]) },
      { name: "Caps", icon: "🧢", template: "apparel", seed: P(18, 1, [1, 10, 25, 50, 100], [], [3, 6]) },
      { name: "Coveralls", icon: "🦺", template: "apparel", seed: P(65, 5, [5, 10, 25, 50], [], [5, 8]) },
    ],
  },
  {
    name: "Packaging", shortName: "Packaging", slug: "packaging", tagline: "Boxes, bags",
    icon: "📦", color: "#e6f4ea",
    description: "Branded packaging that makes every delivery memorable — boxes, bags, stickers and wrapping.",
    children: [
      { name: "Packaging Stickers", icon: "🏷️", template: "card", seed: P(0.18, 250, [250, 500, 1000, 2500, 5000], ["Round 5 cm", "Square 5 cm", "Rectangle 8 x 4 cm"]) },
      { name: "Paper Bags", icon: "🛍️", template: "packaging", seed: P(3.2, 100, [100, 250, 500, 1000], ["Small 18 x 24 cm", "Medium 25 x 32 cm", "Large 32 x 40 cm"], [6, 10]) },
      { name: "Customized Boxes", icon: "📦", template: "packaging", seed: P(4.5, 100, [100, 250, 500, 1000], ["Small", "Medium", "Large"], [7, 12], 150) },
      { name: "Wrapping Paper", icon: "🎀", template: "packaging", seed: P(2.4, 50, [50, 100, 250, 500], ["50 x 70 cm Sheet", "70 x 100 cm Sheet"], [5, 8]) },
      { name: "Non-Woven Bags", icon: "👜", template: "packaging", seed: P(4.8, 100, [100, 250, 500, 1000], ["Small", "Medium", "Large"], [7, 10]) },
    ],
  },
  {
    name: "Corporate Gifts", shortName: "Corporate Gifts", slug: "corporate-gifts", tagline: "Mugs, bottles",
    icon: "🎁", color: "#fff4d6",
    description: "Branded corporate gifts your clients and teams will actually use.",
    children: [
      {
        name: "Drinkware", icon: "🥤",
        children: [
          { name: "Mugs", icon: "☕", template: "drinkware", seed: P(18, 10, [10, 25, 50, 100, 250], ["11 oz", "15 oz"], [3, 5]) },
          { name: "Water Bottles", icon: "🍶", template: "drinkware", seed: P(32, 10, [10, 25, 50, 100, 250], ["500 ml", "750 ml"], [4, 7]) },
          { name: "Paper Cups", icon: "🥤", template: "packaging", seed: P(0.35, 1000, [1000, 2500, 5000, 10000], ["4 oz", "8 oz", "12 oz"], [8, 12]) },
        ],
      },
      {
        name: "Accessories", icon: "🔑",
        children: [
          { name: "Mouse Pads", icon: "🖱️", template: "gift", seed: P(12, 10, [10, 25, 50, 100], ["Standard 22 x 18 cm", "Large 30 x 25 cm"], [3, 5]) },
          { name: "Keychains", icon: "🔑", template: "gift", seed: P(6, 25, [25, 50, 100, 250, 500], ["Acrylic", "Metal", "Leather"], [4, 7]) },
          { name: "Luggage Bags", icon: "🧳", template: "gift", seed: P(85, 5, [5, 10, 25, 50], ["Cabin", "Duffel"], [7, 12]) },
        ],
      },
      {
        name: "Photo Products", icon: "🖼️",
        children: [
          { name: "Photo Frames", icon: "🖼️", template: "gift", seed: P(35, 1, [1, 5, 10, 25], ["A5", "A4", "A3"], [3, 5]) },
          {
            name: "Photo Books", icon: "📚",
            children: [
              { name: "Wedding Albums", icon: "💍", template: "photo", seed: P(220, 1, [1, 2, 3, 5], ["30 x 30 cm", "30 x 40 cm"], [7, 12]) },
              { name: "Birthday Books", icon: "🎂", template: "photo", seed: P(120, 1, [1, 2, 3, 5], ["20 x 20 cm", "30 x 30 cm"], [5, 8]) },
              { name: "Travel Books", icon: "✈️", template: "photo", seed: P(140, 1, [1, 2, 3, 5], ["20 x 20 cm", "30 x 30 cm"], [5, 8]) },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Marketing Materials", shortName: "Marketing Materials", slug: "marketing-materials", tagline: "Banners, roll-ups",
    icon: "📣", color: "#f1eafd",
    description: "High-impact marketing materials for events, retail and outdoor promotion.",
    children: [
      { name: "Banners", icon: "🎌", template: "largeFormat", seed: P(55, 1, SMALL_Q, ["1 x 2 m", "2 x 3 m", "3 x 5 m"], [2, 3]) },
      { name: "Posters", icon: "🖼️", template: "largeFormat", seed: P(9, 5, [5, 10, 25, 50, 100], ["A3", "A2", "A1"], [1, 3]) },
      { name: "Brochures", icon: "📰", template: "card", seed: P(1.2, 100, PAPER_Q, ["A4 Tri-fold", "A4 Bi-fold", "A5"], [3, 5]) },
      { name: "Roll-ups", icon: "🗞️", template: "largeFormat", seed: P(145, 1, [1, 2, 5, 10, 25], ["85 x 200 cm", "100 x 200 cm", "120 x 200 cm"], [2, 4]) },
      { name: "Car Sunshades", icon: "🚗", template: "largeFormat", seed: P(38, 10, [10, 25, 50, 100], ["Standard 130 x 70 cm"], [5, 8]) },
      { name: "Floor Mats", icon: "🧽", template: "largeFormat", seed: P(95, 1, [1, 5, 10, 25], ["60 x 90 cm", "90 x 150 cm"], [5, 8]) },
    ],
  },
  {
    name: "Signages", shortName: "Signages", slug: "signages", tagline: "LED boards",
    icon: "🪧", color: "#e4f4f7",
    description: "Indoor and outdoor signage — wall signs, wall graphics and LED light boards.",
    children: [
      { name: "Wall Mounted Signages", icon: "🪧", template: "signage", seed: P(280, 1, [1, 2, 5, 10], ["60 x 40 cm", "100 x 60 cm", "150 x 80 cm"], [5, 9]) },
      { name: "Wall Stickers", icon: "🧱", template: "largeFormat", seed: P(65, 1, [1, 2, 5, 10], ["1 x 1 m", "2 x 1 m", "3 x 2 m"], [3, 5]) },
      { name: "LED Light Boards", icon: "💡", template: "signage", seed: P(650, 1, [1, 2, 5], ["60 x 40 cm", "100 x 60 cm", "150 x 80 cm"], [8, 14]) },
    ],
  },
  {
    name: "Promotional Giveaways", shortName: "Giveaways", slug: "giveaways", tagline: "Coupons, loyalty",
    icon: "🎟️", color: "#fde8ef",
    description: "Drive repeat business with printed scratch coupons and loyalty cards.",
    children: [
      { name: "Scratch Coupons", icon: "🎫", template: "card", seed: P(0.65, 250, [250, 500, 1000, 2500], ["Standard 9 x 5.5 cm", "A6"], [4, 6]) },
      { name: "Loyalty Cards", icon: "💳", template: "card", seed: P(0.4, 250, [250, 500, 1000, 2500], ["Standard 9 x 5.5 cm", "PVC 8.5 x 5.4 cm"], [3, 5]) },
    ],
  },
  {
    name: "Trophies & Mementos", shortName: "Trophies & Mementos", slug: "mementos", tagline: "Crystal awards",
    icon: "🏆", color: "#eef0f3",
    description: "Custom awards and mementos to celebrate achievements.",
    children: [
      { name: "Custom Shape Awards", icon: "🏅", template: "award", seed: P(75, 1, [1, 5, 10, 25], ["Small 15 cm", "Medium 20 cm", "Large 25 cm"], [5, 8]) },
      { name: "Crystal Awards", icon: "🏆", template: "award", seed: P(120, 1, [1, 5, 10, 25], ["Small 15 cm", "Medium 20 cm", "Large 25 cm"], [5, 8]) },
    ],
  },
];

const FEATURED = new Set(["business-cards", "t-shirts", "customized-boxes", "roll-ups", "corporate-mugs", "crystal-awards", "paper-bags", "banners"]);

const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const TEMPLATE_COPY: Record<Template, { specs: [string, string][]; faqs: [string, string][]; blurb: string }> = {
  card: {
    blurb: "printed in full colour on premium card stock with your choice of matte, gloss or spot-UV finish",
    specs: [["Print", "Full colour (CMYK)"], ["Bleed", "3 mm on all sides"], ["File types", "PDF, PNG, JPG"], ["Resolution", "300 DPI minimum"]],
    faqs: [["What file format should I upload?", "Print-ready PDF is best. High-resolution PNG or JPG (300 DPI) also works."], ["Can I see a proof before printing?", "Yes. Our team checks every file and sends a digital proof for approval before production."]],
  },
  paper: {
    blurb: "printed on quality paper stock to keep your brand consistent across every document",
    specs: [["Print", "Full colour (CMYK)"], ["Bleed", "3 mm"], ["File types", "PDF, PNG, JPG"]],
    faqs: [["Do you print on both sides?", "Yes — mention it in the notes or contact us for double-sided options."], ["Can you match my brand colours?", "We calibrate to your CMYK values; Pantone matching is available on request."]],
  },
  book: {
    blurb: "with sequential numbering and carbonless copies for invoices, receipts and delivery notes",
    specs: [["Numbering", "Sequential, red ink"], ["Paper", "NCR carbonless"], ["Colours", "White / Pink / Yellow copies"]],
    faqs: [["Can you add numbering?", "Yes, every set is numbered sequentially at no extra cost."]],
  },
  apparel: {
    blurb: "with DTF, screen-print or embroidery branding — perfect for teams, events and uniforms",
    specs: [["Fabric", "100% cotton / poly-cotton blend"], ["Print methods", "DTF, Screen print, Embroidery"], ["Sizes", "S – 3XL"]],
    faqs: [["Which print type should I choose?", "DTF suits full-colour designs in small runs, screen print is the most economical for 50+ pieces, and embroidery gives a premium, durable finish for logos."], ["Can I mix sizes in one order?", "Yes. Add each size as a separate cart line, or list the size breakdown in the notes."]],
  },
  drinkware: {
    blurb: "with vibrant, dishwasher-safe printing that lasts",
    specs: [["Print", "Sublimation / UV"], ["Dishwasher safe", "Yes (ceramic)"], ["Gift box", "Available on request"]],
    faqs: [["Is the print dishwasher safe?", "Yes, our sublimation prints on ceramic are dishwasher safe."]],
  },
  largeFormat: {
    blurb: "printed in large format with weather-resistant inks for indoor and outdoor use",
    specs: [["Print", "Eco-solvent / UV large format"], ["Use", "Indoor & outdoor"], ["Resolution", "150 DPI at full size"]],
    faqs: [["Is it suitable for outdoor use?", "Yes — our inks and materials are UV and weather resistant."], ["Do you deliver and install?", "Delivery is included in checkout; installation can be arranged via a custom quote."]],
  },
  packaging: {
    blurb: "custom branded to make every delivery an experience",
    specs: [["Print", "Full colour (CMYK)"], ["Eco options", "Kraft and recyclable boards"], ["Die-line", "Provided on request"]],
    faqs: [["Can you supply a die-line template?", "Yes. Request a design and we'll send the die-line for your size."]],
  },
  signage: {
    blurb: "fabricated to a professional standard with optional LED illumination and installation",
    specs: [["Materials", "Acrylic, ACP, Stainless steel"], ["Lighting", "Optional LED backlight"], ["Installation", "Available across the UAE"]],
    faqs: [["Do you handle permits?", "We can advise on municipality requirements; permits are quoted separately."]],
  },
  award: {
    blurb: "personalised with UV printing or laser engraving for a lasting impression",
    specs: [["Personalisation", "UV print or laser engraving"], ["Base", "Included"], ["Packaging", "Optional gift box"]],
    faqs: [["Can each award have a different name?", "Yes — upload a list of names with your design or add them in the notes."]],
  },
  gift: {
    blurb: "branded with your logo — ideal for corporate giveaways and events",
    specs: [["Branding", "Print or laser engraving"], ["Logo area", "Varies by product"]],
    faqs: [["Can I order a sample first?", "Yes — order the minimum quantity as a sample, or contact us for a pre-production sample."]],
  },
  photo: {
    blurb: "printed on archival photo paper and bound to last a lifetime",
    specs: [["Paper", "Archival photo paper"], ["Binding", "Perfect bound / Layflat"], ["Pages", "20 pages included"]],
    faqs: [["How do I send my photos?", "Upload a PDF of your layout, or request a design and share your photos with our team."]],
  },
};

// ------------------------------------------------------------------ main
async function main() {
  console.log(`Seeding ${DATABASE_URL.replace(/\/\/[^@]*@/, "//***@")}`);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const isEmpty = async (table: any) => (await db.select({ n: count() }).from(table))[0].n === 0;

  if (RESET) {
    await db.transaction(async (tx) => {
      for (const t of [featuredItems, banners, testimonials, promotions, faqs, pages, siteSettings]) await tx.delete(t);
      await tx.delete(products);
      // Children before parents (the parent link doesn't cascade).
      for (let left = 1; left > 0; ) {
        await tx.execute(`delete from categories c where not exists (select 1 from categories k where k.parent = c.id)`);
        left = (await tx.select({ n: count() }).from(categories))[0].n;
      }
    });
    console.log("Reset catalog and content tables");
  }

  // --- Admin
  const email = (process.env.ADMIN_EMAIL || "admin@example.com").toLowerCase();
  const [admin] = await db.select({ id: adminUsers.id }).from(adminUsers).where(eq(adminUsers.email, email)).limit(1);
  if (!admin) {
    const password = process.env.ADMIN_PASSWORD;
    if (!password || password.length < 8) throw new Error("Set ADMIN_PASSWORD (min 8 chars) in .env.local");
    await db.insert(adminUsers).values({ name: "Store Admin", email, role: "owner", passwordHash: await bcrypt.hash(password, 12) });
    console.log(`Created admin ${email}`);
  }

  // --- Catalog
  if (await isEmpty(categories)) {
    const usedSlugs = new Set<string>();
    let productCount = 0;

    const createNode = async (node: Node, parent: string | null, ancestors: string[], order: number, root: Root) => {
      const isRoot = !parent;
      const r = node as Root;
      const [cat] = await db.insert(categories).values({
        name: node.name,
        shortName: isRoot ? r.shortName : "",
        tagline: isRoot ? r.tagline : "",
        slug: isRoot ? r.slug : slugify(node.name),
        description: isRoot ? r.description : `${node.name} — part of our ${root.name.toLowerCase()} range.`,
        icon: node.icon,
        color: root.color,
        parent,
        order,
      }).returning({ id: categories.id });
      const path = [...ancestors, cat.id];
      if (node.children) {
        for (const [i, child] of node.children.entries()) await createNode(child, cat.id, path, i, root);
      }
      if (node.template && node.seed) {
        let slug = slugify(node.name);
        if (usedSlugs.has(slug)) slug = `${slugify(root.shortName.split(" ")[0])}-${slug}`;
        usedSlugs.add(slug);
        const options = optionsFor(node.template, node.seed.sizes).filter((g) => g.choices.length);
        const pricing: ProductPricing = {
          basePrice: node.seed.base,
          minQuantity: node.seed.min,
          quantityStep: 1,
          quantityPresets: node.seed.presets,
          quantityTiers: node.seed.min >= 100 ? qtyTiersLarge : qtyTiersSmall,
          setupFee: node.seed.setup ?? (node.template === "apparel" ? 0 : 0),
          designFee: node.seed.base * node.seed.min > 200 ? 75 : 50,
          discountPercent: 0,
        };
        const copy = TEMPLATE_COPY[node.template];
        const name = slug.startsWith("corporate-") ? `Corporate ${node.name}` : slug.startsWith("stationery-") ? `Printed ${node.name}` : node.name;
        await db.insert(products).values({
          name: slug === "mugs" ? "Printed Mugs" : name,
          slug: slug === "mugs" ? "printed-mugs" : slug,
          sku: `PH-${String(++productCount).padStart(3, "0")}`,
          category: cat.id,
          categoryPath: path,
          shortDescription: `Custom ${node.name.toLowerCase()} ${copy.blurb}.`,
          description: `Our custom ${node.name.toLowerCase()} are ${copy.blurb}.\n\nChoose your options, see the price update instantly, then upload your artwork or let our in-house designers create it for you. Every file is checked by our prepress team before printing, and you'll receive a proof for approval.\n\nNeed a large quantity or a special size? Request a bulk quote and we'll get back to you within 2 hours.`,
          specifications: [
            ...copy.specs.map(([label, value]) => ({ label, value })),
            { label: "Minimum order", value: `${node.seed.min} pcs` },
            { label: "Production", value: `${node.seed.days[0]}–${node.seed.days[1]} working days` },
          ],
          faqs: [
            ...copy.faqs.map(([question, answer]) => ({ question, answer })),
            { question: "How long does delivery take?", answer: `Production takes ${node.seed.days[0]}–${node.seed.days[1]} working days after proof approval. Delivery across the UAE usually takes 1–2 days after dispatch.` },
          ],
          options,
          pricing,
          deliveryTime: { minDays: node.seed.days[0], maxDays: node.seed.days[1] },
          allowUpload: true,
          allowDesignRequest: true,
          designOnline: false,
          isFeatured: FEATURED.has(slug),
          tags: [node.name.toLowerCase(), root.shortName.toLowerCase()],
          rating: Math.round((4.5 + Math.random() * 0.5) * 10) / 10,
          reviewCount: 10 + Math.floor(Math.random() * 240),
          // Business cards lead "Most popular" and the homepage Quick Order, as in the design.
          popularity: slug === "business-cards" ? 1000 : FEATURED.has(slug) ? 100 + Math.floor(Math.random() * 100) : Math.floor(Math.random() * 100),
          startingPrice: startingPrice(pricing, options),
        });
      }
      return cat;
    };

    for (const [i, root] of CATALOG.entries()) await createNode(root, null, [], i, root);
    console.log(`Created ${(await db.select({ n: count() }).from(categories))[0].n} categories and ${productCount} products`);
  }

  // --- Settings
  if (await isEmpty(siteSettings)) {
    await db.insert(siteSettings).values({ key: "main", data: {
      siteName: "Breakthrough",
      tagline: "Custom printing, delivered across the UAE",
      currency: "AED",
      announcement: "Free delivery on orders above AED 199 · Bulk / Custom Quote available",
      topLinks: [
        { label: "Design Services", href: "/design-services" },
        { label: "Help & FAQ", href: "/faq" },
        { label: "Contact", href: "/contact" },
      ],
      contact: {
        email: "hello@printhub.example",
        phone: "+971 4 000 0000",
        whatsapp: "+971 50 000 0000",
        address: "Office 101, Business Bay, Dubai, United Arab Emirates",
        hours: "Sat – Thu, 9:00 AM – 7:00 PM",
        mapUrl: "",
      },
      social: [
        { label: "Instagram", url: "https://instagram.com/" },
        { label: "Facebook", url: "https://facebook.com/" },
        { label: "LinkedIn", url: "https://linkedin.com/" },
      ],
      company: {
        legalName: "PrintHub Printing Services LLC",
        trn: "",
        about: "Breakthrough is a one-stop custom printing partner for businesses across the UAE — stationery, apparel, packaging, corporate gifts, signage and more.",
        founded: "2015",
      },
      shipping: { standardCharge: 25, expressCharge: 45, freeThreshold: 199, standardDays: "2–4 working days", expressDays: "Next working day" },
      tax: { label: "VAT", rate: 5, inclusive: false },
      payment: {
        codEnabled: true,
        bankTransferEnabled: true,
        bankDetails: "Bank: Example Bank\nAccount name: PrintHub Printing Services LLC\nIBAN: AE00 0000 0000 0000 0000 000",
        cardEnabled: false,
      },
      howItWorks: [
        { title: "Choose a product", description: "Browse 50+ customisable print products.", icon: "🛒" },
        { title: "Customise & price", description: "Pick size, material, finish and quantity — the price updates live.", icon: "⚙️" },
        { title: "Upload or request design", description: "Upload your artwork, or let our designers create it.", icon: "🎨" },
        { title: "We print & deliver", description: "Proof approval, production and fast delivery to your door.", icon: "🚚" },
      ],
      promoCard: { title: "Bulk Orders?", subtitle: "Get a custom quote within 2 hours", href: "/bulk-order", enabled: true },
      quickOrderEnabled: true,
      seo: {
        title: "Breakthrough — Custom Printing Online in the UAE",
        description: "Business cards, apparel, packaging, corporate gifts, banners and signage. Live pricing, upload your design, fast delivery.",
      },
    } });
    console.log("Created site settings");
  }

  if (await isEmpty(banners)) {
    await db.insert(banners).values([
      { badge: "This week's offer · 20% off", title: "Business Cards that make the first impression", subtitle: "Matte, gloss or UV finish. Live price calculator, upload your own design or let our team create one.", ctaLabel: "Shop Business Cards", ctaLink: "/product/business-cards", secondaryCtaLabel: "Request a Design", secondaryCtaLink: "/design-services", theme: "blue", illustration: "cards", order: 0 },
      { badge: "New · Embroidery available", title: "Team T-shirts printed your way", subtitle: "DTF, screen print or embroidery. Mix sizes and colours in one order.", ctaLabel: "Shop Apparel", ctaLink: "/apparels", secondaryCtaLabel: "Bulk Quote", secondaryCtaLink: "/bulk-order", theme: "dark", illustration: "apparel", order: 1 },
      { badge: "Packaging", title: "Branded boxes & bags that wow", subtitle: "Custom sizes, eco kraft or premium rigid boards — from 100 pieces.", ctaLabel: "Shop Packaging", ctaLink: "/packaging", secondaryCtaLabel: "Get a Quote", secondaryCtaLink: "/bulk-order", theme: "green", illustration: "packaging", order: 2 },
      { badge: "Signage", title: "LED boards & signs that get noticed", subtitle: "Fabrication and installation across the UAE.", ctaLabel: "Shop Signages", ctaLink: "/signages", secondaryCtaLabel: "Talk to us", secondaryCtaLink: "/contact", theme: "purple", illustration: "signage", order: 3 },
    ]);
  }

  if (await isEmpty(promotions)) {
    await db.insert(promotions).values([
      { title: "Free delivery over AED 199", description: "On all standard deliveries across the UAE.", icon: "🚚", color: "#e8f0fe", order: 0 },
      { title: "10% off first order", description: "Use the code at checkout or mention it in your quote.", code: "WELCOME10", icon: "🎉", color: "#fff4e6", order: 1 },
      { title: "Free design check", description: "Every file is checked by our prepress team.", icon: "✅", color: "#e6f4ea", order: 2 },
    ]);
  }

  if (await isEmpty(testimonials)) {
    await db.insert(testimonials).values([
      { name: "Sara M.", role: "Marketing Manager", company: "Retail brand", quote: "The live price calculator made budgeting easy and the business cards came out perfect. Delivery was faster than promised.", rating: 5, order: 0 },
      { name: "Ahmed K.", role: "Founder", company: "Coffee shop", quote: "We ordered branded cups, menus and stickers in one go. Great quality and the design team was super helpful.", rating: 5, order: 1 },
      { name: "Priya R.", role: "HR Lead", company: "Tech company", quote: "Our team T-shirts and welcome kits looked premium. The bulk quote came back within the hour.", rating: 5, order: 2 },
      { name: "Daniel F.", role: "Event Planner", company: "Events agency", quote: "Roll-ups and banners delivered next day for a last-minute event. Reliable every time.", rating: 4, order: 3 },
    ]);
  }

  if (await isEmpty(faqs)) {
    const faqRows: [string, string, string][] = [
      ["Ordering", "How do I place an order?", "Choose a product, select your options and quantity, upload your design (or request one), add to cart and check out."],
      ["Ordering", "Is there a minimum order quantity?", "Minimums vary by product and are shown on every product page. For very large or custom orders, use the Bulk Order form."],
      ["Ordering", "Can I get a custom quote?", "Yes — use the Bulk Order / Custom Quote page and we'll reply within 2 working hours."],
      ["Artwork", "What file formats do you accept?", "PDF, PNG, JPG and JPEG. Print-ready PDF with 3 mm bleed at 300 DPI gives the best results."],
      ["Artwork", "I don't have a design. Can you help?", "Yes. Tick “Request a design” on the product page or visit Design Services. Our designers will send you a proof."],
      ["Artwork", "Will I see a proof before printing?", "Always. We send a digital proof for approval and only print once you confirm."],
      ["Delivery", "How long does delivery take?", "Each product shows its production time. Standard delivery is 2–4 working days after production; express is available at checkout."],
      ["Delivery", "Do you deliver outside the UAE?", "Currently we deliver within the UAE. Contact us for international shipping quotes."],
      ["Payment", "Which payment methods do you accept?", "Cash or card on delivery and bank transfer. Online card payments are coming soon."],
      ["Payment", "Do prices include VAT?", "Prices are shown excluding VAT; 5% VAT is added at checkout."],
    ];
    await db.insert(faqs).values(faqRows.map(([group, question, answer], order) => ({ group, question, answer, order })));
  }

  if (await isEmpty(pages)) {
    await db.insert(pages).values([
      {
        slug: "about",
        title: "About Us",
        intro: "Your one-stop custom printing partner in the UAE.",
        body: `## Who we are\nWe help businesses of every size look professional — from a first box of business cards to full corporate gifting programmes and illuminated signage.\n\n## What we print\n- Stationery printing: business cards, letterheads, notebooks, certificates and more\n- Apparel: T-shirts, caps and coveralls with DTF, screen print or embroidery\n- Packaging: boxes, paper bags, stickers and wrapping paper\n- Corporate gifts, marketing materials, signages, promotional giveaways and trophies\n\n## Why customers choose us\n- **Live pricing** — see the exact price as you choose options\n- **Free file check** — every design is reviewed by our prepress team\n- **In-house design team** — no artwork? We'll create it\n- **Fast delivery** across the UAE`,
        seoDescription: "Learn about our custom printing services.",
      },
      {
        slug: "design-services",
        title: "Design Services",
        intro: "No artwork? Our in-house designers will create print-ready designs for you.",
        body: `## How it works\n1. Tell us what you need using the form below or tick “Request a design” on any product.\n2. A designer contacts you to understand your brand and requirements.\n3. You receive a first concept, usually within 1–2 working days.\n4. We refine it with you until it's perfect, then send it to print.\n\n## What we design\n- Logos and brand identity\n- Business cards and stationery sets\n- Flyers, brochures, posters and banners\n- Packaging and labels\n- Apparel artwork and embroidery files\n\n## Pricing\nSimple product designs are charged as a small design fee shown on each product page. Larger projects are quoted individually.`,
        seoDescription: "Professional graphic design for print.",
      },
      {
        slug: "privacy-policy",
        title: "Privacy Policy",
        intro: "How we collect, use and protect your information.",
        body: `## Information we collect\nWhen you place an order, request a quote or contact us we collect your name, email, phone number, delivery address and any files you upload.\n\n## How we use it\n- To process and deliver your orders\n- To respond to enquiries and send quotes\n- To prepare and print your designs\n- To improve our website and services\n\n## Your files\nUploaded artwork is used only to produce your order and is never shared with third parties except our production partners where required.\n\n## Cookies\nWe use essential cookies to keep your cart working and anonymous page-view counts to improve the site.\n\n## Your rights\nYou can request a copy or deletion of your personal data at any time by contacting us.\n\n## Contact\nQuestions about this policy? Get in touch through our Contact page.`,
        seoDescription: "Privacy policy.",
      },
      {
        slug: "terms-and-conditions",
        title: "Terms & Conditions",
        intro: "Please read these terms before placing an order.",
        body: `## Orders\nAll orders are subject to artwork approval. Production starts only after you approve the digital proof.\n\n## Artwork responsibility\nYou are responsible for checking spelling, layout and colours on the proof. We are not liable for errors approved on the proof.\n\n## Colour accuracy\nPrinted colours may vary slightly from on-screen colours due to differences in screens and print processes.\n\n## Pricing\nPrices are shown in AED and exclude VAT unless stated. We reserve the right to correct pricing errors.\n\n## Delivery\nDelivery times are estimates from proof approval and may vary during peak periods.\n\n## Cancellations & refunds\nOrders can be cancelled free of charge before proof approval. Custom printed products cannot be returned unless faulty or misprinted.\n\n## Intellectual property\nBy uploading artwork you confirm you have the right to reproduce it.`,
        seoDescription: "Terms and conditions.",
      },
    ]);
  }

  await seedFeatured();
  await seedBannerImages();
  await seedProductImages();

  console.log("Seed complete ✔");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(closeDb);
