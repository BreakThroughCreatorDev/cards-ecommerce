import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Put, Query, UseGuards } from "@nestjs/common";
import mongoose from "mongoose";
import { z } from "zod";
import { categorySchema, optionGroupSchema, pricingSchema, productSchema } from "@/lib/validation";
import { roundMoney, startingPrice } from "@/lib/pricing";
import { Category, Product } from "@/models";
import {
  deriveProductFields,
  getAllCategories,
  getCategoryOptions,
  listProducts,
  refreshProductPathsUnder,
  type SortKey,
} from "@/core/catalog";
import type { CategoryDTO } from "@/types";
import { AdminGuard, assertObjectId, HttpError, parse, plain } from "../common/http";

const SORTS: SortKey[] = ["popular", "newest", "price_asc", "price_desc", "name"];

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
    const [products, cats] = await Promise.all([
      Product.find().select("name category isFeatured isActive").sort({ name: 1 }).lean(),
      getAllCategories(false),
    ]);
    const rows = plain<{ _id: string; name: string; category: string; isFeatured: boolean; isActive: boolean }[]>(products);
    return rows.map((p) => ({ ...p, category: cats.find((c) => c._id === p.category)?.name ?? "" }));
  }

  @Get(":id")
  async get(@Param("id") id: string) {
    assertObjectId(id);
    const p = await Product.findById(id).lean();
    if (!p) throw new HttpError(404, "Product not found");
    return p;
  }

  @Post()
  async create(@Body() body: unknown) {
    const data = parse(productSchema, body);
    const derived = await deriveProductFields(data).catch(() => {
      throw new HttpError(400, "Selected category does not exist");
    });
    const product = await Product.create({ ...data, ...derived });
    return { _id: String(product._id), slug: product.slug };
  }

  @Put(":id")
  async update(@Param("id") id: string, @Body() body: unknown) {
    assertObjectId(id);
    const data = parse(productSchema, body);
    const derived = await deriveProductFields(data).catch(() => {
      throw new HttpError(400, "Selected category does not exist");
    });
    const p = await Product.findByIdAndUpdate(id, { ...data, ...derived }, { new: true, runValidators: true });
    if (!p) throw new HttpError(404, "Product not found");
    return { _id: String(p._id), slug: p.slug };
  }

  /** Partial updates from list toggles and the Pricing manager. */
  @Patch(":id")
  async patch(@Param("id") id: string, @Body() body: unknown) {
    assertObjectId(id);
    const patch = parse(
      z.object({ isFeatured: z.boolean(), isActive: z.boolean(), inStock: z.boolean(), pricing: pricingSchema, options: z.array(optionGroupSchema) }).partial(),
      body,
    );
    const p = await Product.findById(id);
    if (!p) throw new HttpError(404, "Product not found");
    if (patch.options) {
      const keys = patch.options.map((o) => o.key);
      if (new Set(keys).size !== keys.length) throw new HttpError(422, "Option keys must be unique");
    }
    Object.assign(p, patch);
    if (patch.pricing || patch.options) {
      const doc = p.toObject();
      p.startingPrice = startingPrice(doc.pricing, doc.options);
    }
    await p.save();
    return { ok: true, startingPrice: p.startingPrice };
  }

  @Delete(":id")
  async remove(@Param("id") id: string) {
    assertObjectId(id);
    // Orders keep their own copy of product name/price, so deleting is safe.
    await Product.deleteOne({ _id: id });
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
      Category.find().sort({ order: 1, name: 1 }).lean(),
      Product.aggregate([{ $unwind: "$categoryPath" }, { $group: { _id: "$categoryPath", n: { $sum: 1 } } }]),
    ]);
    const byCat = new Map(counts.map((c: { _id: unknown; n: number }) => [String(c._id), c.n]));
    return plain<CategoryDTO[]>(cats).map((c) => ({ ...c, parent: c.parent ?? null, productCount: byCat.get(c._id) ?? 0 }));
  }

  /** Flattened tree for dropdowns: { _id, label, depth }. */
  @Get("options")
  options() {
    return getCategoryOptions();
  }

  @Post()
  async create(@Body() body: unknown) {
    const data = parse(categorySchema, body);
    if (data.parent && !(await Category.exists({ _id: data.parent }))) throw new HttpError(400, "Parent category not found");
    return Category.create(data);
  }

  @Put(":id")
  async update(@Param("id") id: string, @Body() body: unknown) {
    assertObjectId(id);
    const data = parse(categorySchema, body);
    const existing = await Category.findById(id);
    if (!existing) throw new HttpError(404, "Category not found");

    // Prevent cycles: the new parent can't be this category or one of its descendants.
    if (data.parent) {
      let cursor: string | null = data.parent;
      let guard = 0;
      while (cursor && guard++ < 20) {
        if (cursor === id) throw new HttpError(400, "A category can't be moved inside itself.");
        const parent: { parent: unknown } | null = await Category.findById(cursor).select("parent").lean<{ parent: unknown }>();
        if (!parent) throw new HttpError(400, "Parent category not found");
        cursor = parent.parent ? String(parent.parent) : null;
      }
    }
    const parentChanged = String(existing.parent ?? "") !== String(data.parent ?? "");
    Object.assign(existing, data);
    await existing.save();
    if (parentChanged) await refreshProductPathsUnder(id);
    return existing;
  }

  @Delete(":id")
  async remove(@Param("id") id: string) {
    assertObjectId(id);
    const [children, products] = await Promise.all([
      Category.countDocuments({ parent: id }),
      Product.countDocuments({ categoryPath: id }),
    ]);
    if (children) throw new HttpError(409, `Move or delete its ${children} subcategor${children > 1 ? "ies" : "y"} first.`);
    if (products) throw new HttpError(409, `${products} product(s) are assigned to this category. Reassign them first.`);
    await Category.deleteOne({ _id: id });
    return { ok: true };
  }
}

// ------------------------------------------------------------------ pricing
const bulkSchema = z.object({
  categoryId: z.string().regex(/^[a-f\d]{24}$/i).nullable(),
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
    const filter = categoryId ? { categoryPath: new mongoose.Types.ObjectId(categoryId) } : {};
    const products = await Product.find(filter);
    for (const p of products) {
      const current = Number(p.pricing[field]) || 0;
      let next = mode === "percent" ? current * (1 + value / 100) : value;
      if (field === "discountPercent") next = Math.min(90, Math.max(0, next));
      p.pricing[field] = roundMoney(Math.max(0, next));
      p.startingPrice = startingPrice(p.toObject().pricing, p.toObject().options);
      await p.save();
    }
    return { updated: products.length };
  }
}

@Module({ controllers: [ProductsController, CategoriesController, PricingController] })
export class CatalogModule {}
