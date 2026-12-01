import { Body, Controller, Delete, Get, Module, Param, Post, Put, UseGuards } from "@nestjs/common";
import type { Model } from "mongoose";
import type { ZodTypeAny } from "zod";
import {
  bannerSchema,
  faqSchema,
  featuredItemSchema,
  featuredStripSchema,
  pageSchema,
  promotionSchema,
  settingsSchema,
  testimonialSchema,
} from "@/lib/validation";
import { Banner, Faq, FeaturedItem, Page, Promotion, SiteSettings, Testimonial } from "@/models";
import { loadSettings } from "@/core/settings";
import { getAllFeaturedItems, getFeaturedProductRefs } from "@/core/featured";
import { AdminGuard, assertObjectId, HttpError, parse, plain } from "../common/http";

// Homepage content collections editable through one generic CRUD API.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CONTENT: Record<string, { model: Model<any>; schema: ZodTypeAny; sort: Record<string, 1 | -1> }> = {
  banners: { model: Banner, schema: bannerSchema, sort: { order: 1 } },
  testimonials: { model: Testimonial, schema: testimonialSchema, sort: { order: 1 } },
  promotions: { model: Promotion, schema: promotionSchema, sort: { order: 1 } },
  faqs: { model: Faq, schema: faqSchema, sort: { group: 1, order: 1 } },
  "featured-items": { model: FeaturedItem, schema: featuredItemSchema, sort: { order: 1 } },
};

function resource(name: string) {
  const r = CONTENT[name];
  if (!r) throw new HttpError(404, "Unknown content type");
  return r;
}

@Controller("admin/content")
@UseGuards(AdminGuard)
export class ContentController {
  @Get(":resource")
  async list(@Param("resource") name: string) {
    const r = resource(name);
    return r.model.find().sort(r.sort).lean();
  }

  @Post(":resource")
  async create(@Param("resource") name: string, @Body() body: unknown) {
    const r = resource(name);
    return r.model.create(parse(r.schema, body));
  }

  @Put(":resource/:id")
  async update(@Param("resource") name: string, @Param("id") id: string, @Body() body: unknown) {
    const r = resource(name);
    assertObjectId(id);
    const doc = await r.model.findByIdAndUpdate(id, parse(r.schema, body), { new: true, runValidators: true });
    if (!doc) throw new HttpError(404, "Not found");
    return doc;
  }

  @Delete(":resource/:id")
  async remove(@Param("resource") name: string, @Param("id") id: string) {
    const r = resource(name);
    assertObjectId(id);
    await r.model.deleteOne({ _id: id });
    return { ok: true };
  }
}

@Controller("admin/featured-strip")
@UseGuards(AdminGuard)
export class FeaturedStripController {
  /** Everything the Featured strip manager needs: intro card, tiles, product picker, currency. */
  @Get()
  async get() {
    const [settings, items, products] = await Promise.all([loadSettings(), getAllFeaturedItems(), getFeaturedProductRefs()]);
    return { header: settings.featuredStrip, items, products, currency: settings.currency };
  }

  /** Saves only the intro card, leaving other settings untouched. */
  @Put()
  async update(@Body() body: unknown) {
    const data = parse(featuredStripSchema, body);
    await SiteSettings.findOneAndUpdate({ key: "main" }, { $set: { featuredStrip: data } }, { upsert: true, runValidators: true });
    return { ok: true };
  }
}

const PAGE_SLUGS = ["about", "design-services", "privacy-policy", "terms-and-conditions"];

@Controller("admin/pages")
@UseGuards(AdminGuard)
export class PagesController {
  /** The editable information pages, in a fixed order (missing ones come back empty). */
  @Get()
  async list() {
    const pages = plain<{ slug: string; title: string; intro: string; body: string; seoDescription: string }[]>(
      await Page.find({ slug: { $in: PAGE_SLUGS } }).lean(),
    );
    return PAGE_SLUGS.map(
      (slug) => pages.find((p) => p.slug === slug) ?? { slug, title: slug.replace(/-/g, " "), intro: "", body: "", seoDescription: "" },
    );
  }

  @Put(":slug")
  async update(@Param("slug") slug: string, @Body() body: unknown) {
    if (!PAGE_SLUGS.includes(slug)) throw new HttpError(404, "Unknown page");
    const data = parse(pageSchema, body);
    return Page.findOneAndUpdate({ slug }, { ...data, slug }, { new: true, upsert: true });
  }
}

@Controller("admin/settings")
@UseGuards(AdminGuard)
export class SettingsController {
  /** Full site settings, with defaults filled in. */
  @Get()
  get() {
    return loadSettings();
  }

  @Put()
  async update(@Body() body: unknown) {
    const data = parse(settingsSchema, body);
    await SiteSettings.findOneAndUpdate({ key: "main" }, { ...data, key: "main" }, { upsert: true, runValidators: true });
    return { ok: true };
  }
}

@Module({ controllers: [ContentController, FeaturedStripController, PagesController, SettingsController] })
export class ContentModule {}
