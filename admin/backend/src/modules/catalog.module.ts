import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Put, Query, UseGuards } from "@nestjs/common";
import { asc, count, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { categorySchema, optionGroupSchema, pricingSchema, productSchema } from "@/lib/validation";
import { roundMoney, startingPrice } from "@/lib/pricing";
import { db, isId, toDTO, toDTOs } from "@/lib/db";
import { categories, products } from "@/db/schema";
import {
  deriveProductFields,
  getAllCategories,
  getCategoryOptions,
  inCategory,
  listProducts,
  refreshProductPathsUnder,
  type SortKey,
} from "@/core/catalog";
import type { CategoryDTO } from "@/types";
import { AdminGuard, assertId, HttpError, parse } from "../common/http";

const SORTS: SortKey[] = ["popular", "newest", "price_asc", "price_desc", "name"];

async function categoryExists(id: string) {
  const [c] = await db.select({ id: categories.id }).from(categories).where(eq(categories.id, id)).limit(1);
  return !!c;
}

// ------------------------------------------------------------------ products
@Controller("admin/products")
@UseGuards(AdminGuard)
export class ProductsController {
  /** Paginated list incl. inactive products. ?q, ?category, ?featured=1, ?page, ?limit (≤100), ?sort */
  @Get()
  list(
    @Query("q") q?: string,
    @Query("category") category?: string,
    @Query("featured") featured?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("sort") sort?: string,
  ) {
    return listProducts({
      q: q || undefined,
      categoryId: category || undefined,
      featured: featured === "1",
      page: Number(page) || 1,
      limit: Math.min(Number(limit) || 50, 100),
      sort: SORTS.includes(sort as SortKey) ? (sort as SortKey) : "newest",
      includeInactive: true,
    });
  }

  /** Light rows for the "Featured products" toggle list. */
  @Get("flags")
  async flags() {
    const [list, cats] = await Promise.all([
      db
        .select({ id: products.id, name: products.name, category: products.category, isFeatured: products.isFeatured, isActive: products.isActive })
        .from(products)
        .orderBy(asc(products.name)),
      getAllCategories(false),
    ]);
    const rows = toDTOs<{ _id: string; name: string; category: string; isFeatured: boolean; isActive: boolean }[]>(list);
    return rows.map((p) => ({ ...p, category: cats.find((c) => c._id === p.category)?.name ?? "" }));
  }

  @Get(":id")
  async get(@Param("id") id: string) {
    assertId(id);
    const [p] = await db.select().from(products).where(eq(products.id, id)).limit(1);
    if (!p) throw new HttpError(404, "Product not found");
    return toDTO(p);
  }

  @Post()
  async create(@Body() body: unknown) {
    const data = parse(productSchema, body);
    const derived = await deriveProductFields(data).catch(() => {
      throw new HttpError(400, "Selected category does not exist");
    });
    const [product] = await db
      .insert(products)
      .values({ ...data, ...derived })
      .returning({ id: products.id, slug: products.slug });
    return { _id: product.id, slug: product.slug };
  }

  @Put(":id")
  async update(@Param("id") id: string, @Body() body: unknown) {
    assertId(id);
    const data = parse(productSchema, body);
    const derived = await deriveProductFields(data).catch(() => {
      throw new HttpError(400, "Selected category does not exist");
    });
    const [p] = await db
      .update(products)
      .set({ ...data, ...derived })
      .where(eq(products.id, id))
      .returning({ id: products.id, slug: products.slug });
    if (!p) throw new HttpError(404, "Product not found");
    return { _id: p.id, slug: p.slug };
  }

  /** Partial updates from list toggles and the Pricing manager. */
  @Patch(":id")
  async patch(@Param("id") id: string, @Body() body: unknown) {
    assertId(id);
    const patch = parse(
      z.object({ isFeatured: z.boolean(), isActive: z.boolean(), inStock: z.boolean(), pricing: pricingSchema, options: z.array(optionGroupSchema) }).partial(),
      body,
    );
    const [p] = await db
      .select({ pricing: products.pricing, options: products.options, startingPrice: products.startingPrice })
      .from(products)
      .where(eq(products.id, id))
      .limit(1);
    if (!p) throw new HttpError(404, "Product not found");
    if (patch.options) {
      const keys = patch.options.map((o) => o.key);
      if (new Set(keys).size !== keys.length) throw new HttpError(422, "Option keys must be unique");
    }
    const from =
      patch.pricing || patch.options ? startingPrice(patch.pricing ?? p.pricing, patch.options ?? p.options) : p.startingPrice;
    await db
      .update(products)
      .set({ ...patch, startingPrice: from })
      .where(eq(products.id, id));
    return { ok: true, startingPrice: from };
  }

  @Delete(":id")
  async remove(@Param("id") id: string) {
    assertId(id);
    // Orders keep their own copy of product name/price, so deleting is safe.
    await db.delete(products).where(eq(products.id, id));
    return { ok: true };
  }
}

// ------------------------------------------------------------------ categories
@Controller("admin/categories")
@UseGuards(AdminGuard)
export class CategoriesController {
  /** All categories with the number of products in each (including subcategories). */
  @Get()
  async list() {
    const [cats, counts] = await Promise.all([
      db.select().from(categories).orderBy(asc(categories.order), asc(categories.name)),
      db.execute<{ id: string; n: number }>(
        sql`select c.id, count(*)::int as n from ${products} p, unnest(p.category_path) as c(id) group by c.id`
      ),
    ]);
    const byCat = new Map(counts.rows.map((c) => [c.id, c.n]));
    return toDTOs<CategoryDTO[]>(cats).map((c) => ({ ...c, productCount: byCat.get(c._id) ?? 0 }));
  }

  /** Flattened tree for dropdowns: { _id, label, depth }. */
  @Get("options")
  options() {
    return getCategoryOptions();
  }

  @Post()
  async create(@Body() body: unknown) {
    const data = parse(categorySchema, body);
    if (data.parent && !(await categoryExists(data.parent))) throw new HttpError(400, "Parent category not found");
    const [created] = await db.insert(categories).values(data).returning();
    return toDTO(created);
  }

  @Put(":id")
  async update(@Param("id") id: string, @Body() body: unknown) {
    assertId(id);
    const data = parse(categorySchema, body);
    const [existing] = await db.select({ parent: categories.parent }).from(categories).where(eq(categories.id, id)).limit(1);
    if (!existing) throw new HttpError(404, "Category not found");

    // Prevent cycles: the new parent can't be this category or one of its descendants.
    if (data.parent) {
      let cursor: string | null = data.parent;
      let guard = 0;
      while (cursor && guard++ < 20) {
        if (cursor === id) throw new HttpError(400, "A category can't be moved inside itself.");
        const [parent]: { parent: string | null }[] = isId(cursor)
          ? await db.select({ parent: categories.parent }).from(categories).where(eq(categories.id, cursor)).limit(1)
          : [];
        if (!parent) throw new HttpError(400, "Parent category not found");
        cursor = parent.parent;
      }
    }
    const parentChanged = String(existing.parent ?? "") !== String(data.parent ?? "");
    const [updated] = await db.update(categories).set(data).where(eq(categories.id, id)).returning();
    if (parentChanged) await refreshProductPathsUnder(id);
    return toDTO(updated);
  }

  @Delete(":id")
  async remove(@Param("id") id: string) {
    assertId(id);
    const [[{ children }], [{ assigned }]] = await Promise.all([
      db.select({ children: count() }).from(categories).where(eq(categories.parent, id)),
      db.select({ assigned: count() }).from(products).where(inCategory(id)),
    ]);
    if (children) throw new HttpError(409, `Move or delete its ${children} subcategor${children > 1 ? "ies" : "y"} first.`);
    if (assigned) throw new HttpError(409, `${assigned} product(s) are assigned to this category. Reassign them first.`);
    await db.delete(categories).where(eq(categories.id, id));
    return { ok: true };
  }
}

// ------------------------------------------------------------------ pricing
const bulkSchema = z.object({
  categoryId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i).nullable(),
  field: z.enum(["basePrice", "discountPercent", "designFee", "setupFee"]),
  mode: z.enum(["percent", "set"]),
  value: z.coerce.number().min(-90).max(100000),
});

@Controller("admin/pricing")
@UseGuards(AdminGuard)
export class PricingController {
  /** Bulk price adjustments, e.g. "+5% base price on all Packaging". */
  @Post("bulk")
  async bulk(@Body() body: unknown) {
    const { categoryId, field, mode, value } = parse(bulkSchema, body);
    return db.transaction(async (tx) => {
      const list = await tx
        .select({ id: products.id, pricing: products.pricing, options: products.options })
        .from(products)
        .where(categoryId ? inCategory(categoryId) : undefined);
      for (const p of list) {
        const current = Number(p.pricing[field]) || 0;
        let next = mode === "percent" ? current * (1 + value / 100) : value;
        if (field === "discountPercent") next = Math.min(90, Math.max(0, next));
        const pricing = { ...p.pricing, [field]: roundMoney(Math.max(0, next)) };
        await tx
          .update(products)
          .set({ pricing, startingPrice: startingPrice(pricing, p.options) })
          .where(eq(products.id, p.id));
      }
      return { updated: list.length };
    });
  }
}

@Module({ controllers: [ProductsController, CategoriesController, PricingController] })
export class CatalogModule {}
