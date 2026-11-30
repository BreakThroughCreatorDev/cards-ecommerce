import type { Model } from "mongoose";
import type { ZodTypeAny } from "zod";
import { Banner, Faq, FeaturedItem, Promotion, Testimonial } from "@/models";
import { bannerSchema, faqSchema, featuredItemSchema, promotionSchema, testimonialSchema } from "@/lib/validation";

// Homepage content collections editable through one generic CRUD API.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const CONTENT: Record<string, { model: Model<any>; schema: ZodTypeAny; sort: Record<string, 1 | -1> }> = {
  banners: { model: Banner, schema: bannerSchema, sort: { order: 1 } },
  testimonials: { model: Testimonial, schema: testimonialSchema, sort: { order: 1 } },
  promotions: { model: Promotion, schema: promotionSchema, sort: { order: 1 } },
  faqs: { model: Faq, schema: faqSchema, sort: { group: 1, order: 1 } },
  "featured-items": { model: FeaturedItem, schema: featuredItemSchema, sort: { order: 1 } },
};
