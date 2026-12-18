import { Body, Controller, Delete, Get, Module, Param, Post, Put, UseGuards } from "@nestjs/common";
import { asc, eq, inArray, type SQL } from "drizzle-orm";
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
import { db, toDTO, toDTOs } from "@/lib/db";
import { banners, faqs, featuredItems, pages, promotions, testimonials } from "@/db/schema";
import { loadSettings, saveSettings } from "@/core/settings";
import { getAllFeaturedItems, getFeaturedProductRefs } from "@/core/featured";
import { AdminGuard, assertId, HttpError, parse } from "../common/http";

// Homepage content collections editable through one generic CRUD API.
type ContentTable = typeof banners | typeof testimonials | typeof promotions | typeof faqs | typeof featuredItems;
/** "2026-12-31" (from the admin's date inputs) → Date; empty → null. */
function toDate(v: unknown): Date | null {
  if (v === null || v === undefined || v === "") return null;
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) throw new HttpError(422, "Invalid date");
  return d;
}

type Prepare = (v: Record<string, unknown>) => Record<string, unknown>;
const CONTENT: Record<string, { table: ContentTable; schema: ZodTypeAny; sort: SQL[]; prepare?: Prepare }> = {
  banners: { table: banners, schema: bannerSchema, sort: [asc(banners.order), asc(banners.createdAt)] },
  testimonials: { table: testimonials, schema: testimonialSchema, sort: [asc(testimonials.order), asc(testimonials.createdAt)] },
  promotions: {
    table: promotions,
    schema: promotionSchema,
    sort: [asc(promotions.order), asc(promotions.createdAt)],
    prepare: (v) => ({ ...v, startsAt: toDate(v.startsAt), endsAt: toDate(v.endsAt) }),
  },
  faqs: { table: faqs, schema: faqSchema, sort: [asc(faqs.group), asc(faqs.order), asc(faqs.createdAt)] },
  "featured-items": { table: featuredItems, schema: featuredItemSchema, sort: [asc(featuredItems.order), asc(featuredItems.createdAt)] },
};
// The tables differ in columns; each request's body is validated by that table's Zod schema.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyValues = any;

/** The request body, validated and converted to column values. */
function values(r: (typeof CONTENT)[string], body: unknown): AnyValues {
  const data = parse(r.schema, body);
  return r.prepare ? r.prepare(data) : data;
}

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
    return toDTOs(await db.select().from(r.table as typeof banners).orderBy(...r.sort));
  }

  @Post(":resource")
  async create(@Param("resource") name: string, @Body() body: unknown) {
    const r = resource(name);
    const [row] = await db.insert(r.table as typeof banners).values(values(r, body)).returning();
    return toDTO(row);
  }

  @Put(":resource/:id")
  async update(@Param("resource") name: string, @Param("id") id: string, @Body() body: unknown) {
    const r = resource(name);
    assertId(id);
    const table = r.table as typeof banners;
    const [row] = await db.update(table).set(values(r, body)).where(eq(table.id, id)).returning();
    if (!row) throw new HttpError(404, "Not found");
    return toDTO(row);
  }

  @Delete(":resource/:id")
  async remove(@Param("resource") name: string, @Param("id") id: string) {
    const r = resource(name);
    assertId(id);
    const table = r.table as typeof banners;
    await db.delete(table).where(eq(table.id, id));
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
    await saveSettings({ featuredStrip: data });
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
    const rows = toDTOs<{ slug: string; title: string; intro: string; body: string; seoDescription: string }[]>(
      await db.select().from(pages).where(inArray(pages.slug, PAGE_SLUGS)),
    );
    return PAGE_SLUGS.map(
      (slug) => rows.find((p) => p.slug === slug) ?? { slug, title: slug.replace(/-/g, " "), intro: "", body: "", seoDescription: "" },
    );
  }

  @Put(":slug")
  async update(@Param("slug") slug: string, @Body() body: unknown) {
    if (!PAGE_SLUGS.includes(slug)) throw new HttpError(404, "Unknown page");
    const data = parse(pageSchema, body);
    const [row] = await db
      .insert(pages)
      .values({ ...data, slug })
      .onConflictDoUpdate({ target: pages.slug, set: { ...data, updatedAt: new Date() } })
      .returning();
    return toDTO(row);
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
    await saveSettings(data);
    return { ok: true };
  }
}

@Module({ controllers: [ContentController, FeaturedStripController, PagesController, SettingsController] })
export class ContentModule {}
