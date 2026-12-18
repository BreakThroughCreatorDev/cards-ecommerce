import "server-only";
import { cache } from "react";
import { and, asc, eq, gte, isNull, lte, or } from "drizzle-orm";
import { db, toDTO, toDTOs } from "@/lib/db";
import { banners, faqs, pages, promotions, testimonials } from "@/db/schema";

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

export const getBanners = cache(async () =>
  toDTOs<BannerDTO[]>(await db.select().from(banners).where(eq(banners.isActive, true)).orderBy(asc(banners.order)))
);

export const getTestimonials = cache(async () =>
  toDTOs<TestimonialDTO[]>(
    await db.select().from(testimonials).where(eq(testimonials.isActive, true)).orderBy(asc(testimonials.order)).limit(12)
  )
);

export const getPromotions = cache(async () => {
  const now = new Date();
  return toDTOs<PromotionDTO[]>(
    await db
      .select()
      .from(promotions)
      .where(
        and(
          eq(promotions.isActive, true),
          or(isNull(promotions.startsAt), lte(promotions.startsAt, now)),
          or(isNull(promotions.endsAt), gte(promotions.endsAt, now))
        )
      )
      .orderBy(asc(promotions.order))
  );
});

export const getFaqs = cache(async () =>
  toDTOs<FaqDTO[]>(await db.select().from(faqs).where(eq(faqs.isActive, true)).orderBy(asc(faqs.group), asc(faqs.order)))
);

export const getPage = cache(async (slug: string) => {
  const [row] = await db.select().from(pages).where(eq(pages.slug, slug)).limit(1);
  return toDTO<PageDTO>(row);
});
