import { Schema, model, models, type Model } from "mongoose";

/* eslint-disable @typescript-eslint/no-explicit-any */

// ---------- Homepage hero banners ----------
const BannerSchema = new Schema(
  {
    badge: { type: String, default: "" },
    title: { type: String, required: true },
    subtitle: { type: String, default: "" },
    ctaLabel: { type: String, default: "" },
    ctaLink: { type: String, default: "" },
    secondaryCtaLabel: { type: String, default: "" },
    secondaryCtaLink: { type: String, default: "" },
    image: { type: String, default: "" },
    theme: { type: String, enum: ["blue", "orange", "dark", "green", "purple"], default: "blue" },
    illustration: {
      type: String,
      enum: ["cards", "apparel", "packaging", "signage", "none"],
      default: "cards",
    },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
export const Banner: Model<any> = models.Banner || model("Banner", BannerSchema);

// ---------- Testimonials ----------
const TestimonialSchema = new Schema(
  {
    name: { type: String, required: true },
    role: { type: String, default: "" },
    company: { type: String, default: "" },
    quote: { type: String, required: true },
    rating: { type: Number, default: 5, min: 1, max: 5 },
    avatar: { type: String, default: "" },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
export const Testimonial: Model<any> =
  models.Testimonial || model("Testimonial", TestimonialSchema);

// ---------- Promotional strips shown on the homepage ----------
const PromotionSchema = new Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: "" },
    code: { type: String, default: "" },
    link: { type: String, default: "" },
    icon: { type: String, default: "🏷️" },
    color: { type: String, default: "#fff4e6" },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
  },
  { timestamps: true }
);
export const Promotion: Model<any> = models.Promotion || model("Promotion", PromotionSchema);

// ---------- Homepage "Featured Products" strip tiles ----------
// Each tile can link to a product (title, image and price fall back to it) or stand alone.
const FeaturedItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", default: null },
    title: { type: String, default: "" },
    subtitle: { type: String, default: "" },
    image: { type: String, default: "" },
    badge: { type: String, default: "" },
    price: { type: Number, default: null },
    unitLabel: { type: String, default: "" },
    link: { type: String, default: "" },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
export const FeaturedItem: Model<any> = models.FeaturedItem || model("FeaturedItem", FeaturedItemSchema);

// ---------- FAQ entries ----------
const FaqSchema = new Schema(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true },
    group: { type: String, default: "General" },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
export const Faq: Model<any> = models.Faq || model("Faq", FaqSchema);

// ---------- Editable content pages (About, Privacy, Terms, Design Services) ----------
const PageSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    intro: { type: String, default: "" },
    body: { type: String, default: "" }, // light Markdown
    seoDescription: { type: String, default: "" },
  },
  { timestamps: true }
);
export const Page: Model<any> = models.Page || model("Page", PageSchema);

// ---------- Daily traffic counters for the admin dashboard ----------
const PageViewSchema = new Schema({
  day: { type: String, required: true }, // YYYY-MM-DD
  path: { type: String, required: true },
  views: { type: Number, default: 0 },
});
PageViewSchema.index({ day: 1, path: 1 }, { unique: true });
export const PageView: Model<any> = models.PageView || model("PageView", PageViewSchema);
