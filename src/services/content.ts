import "server-only";
import { cache } from "react";
import { connectDB, serialize } from "@/lib/db";
import { Banner, Faq, Page, Promotion, Testimonial } from "@/models";

export interface BannerDTO {
  _id: string;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaLink: string;
  secondaryCtaLabel: string;
  secondaryCtaLink: string;
  image: string;
  theme: "blue" | "orange" | "dark" | "green" | "purple";
  illustration: "cards" | "apparel" | "packaging" | "signage" | "none";
  order: number;
  isActive: boolean;
}
export interface TestimonialDTO {
  _id: string;
  name: string;
  role: string;
  company: string;
  quote: string;
  rating: number;
  avatar: string;
}
export interface PromotionDTO {
  _id: string;
  title: string;
  description: string;
  code: string;
  link: string;
  icon: string;
  color: string;
}
export interface FaqDTO {
  _id: string;
  question: string;
  answer: string;
  group: string;
}
export interface PageDTO {
  slug: string;
  title: string;
  intro: string;
  body: string;
  seoDescription: string;
  updatedAt: string;
}

export const getBanners = cache(async () => {
  await connectDB();
  return serialize<BannerDTO[]>(await Banner.find({ isActive: true }).sort({ order: 1 }).lean());
});

export const getTestimonials = cache(async () => {
  await connectDB();
  return serialize<TestimonialDTO[]>(
    await Testimonial.find({ isActive: true }).sort({ order: 1 }).limit(12).lean()
  );
});

export const getPromotions = cache(async () => {
  await connectDB();
  const now = new Date();
  return serialize<PromotionDTO[]>(
    await Promotion.find({
      isActive: true,
      $and: [
        { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
        { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
      ],
    })
      .sort({ order: 1 })
      .lean()
  );
});

export const getFaqs = cache(async () => {
  await connectDB();
  return serialize<FaqDTO[]>(await Faq.find({ isActive: true }).sort({ group: 1, order: 1 }).lean());
});

export const getPage = cache(async (slug: string) => {
  await connectDB();
  const doc = await Page.findOne({ slug }).lean();
  return doc ? serialize<PageDTO>(doc) : null;
});
