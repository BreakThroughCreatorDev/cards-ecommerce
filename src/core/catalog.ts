// Framework-neutral catalog logic, shared by the storefront (src/services/catalog.ts adds React's
// request cache on top) and the NestJS admin backend (admin/backend).
import mongoose from "mongoose";
import { connectDB, serialize } from "@/lib/db";
import { Category, Product } from "@/models";
import { escapeRegex } from "@/utils/format";
import { startingPrice } from "@/lib/pricing";
import type { CategoryDTO, ProductDTO } from "@/types";

// ---------------------------------------------------------------- Categories

export const getAllCategories = (async (activeOnly = true): Promise<CategoryDTO[]> => {
  await connectDB();
  const docs = await Category.find(activeOnly ? { isActive: true } : {})
    .sort({ order: 1, name: 1 })
    .lean();
  const cats = serialize<CategoryDTO[]>(docs).map((c) => ({ ...c, parent: c.parent ?? null }));
  // Compute full URL paths (parents first)
  const byId = new Map(cats.map((c) => [c._id, c]));
  const pathOf = (c: CategoryDTO, guard = 0): string => {
    if (c.path) return c.path;
    const parent = c.parent ? byId.get(c.parent) : undefined;
    c.path = (parent && guard < 10 ? pathOf(parent, guard + 1) : "") + "/" + c.slug;
    return c.path;
  };
  cats.forEach((c) => pathOf(c));
  return cats;
});

export function buildTree(cats: CategoryDTO[]): CategoryDTO[] {
  const nodes = new Map(cats.map((c) => [c._id, { ...c, children: [] as CategoryDTO[] }]));
  const roots: CategoryDTO[] = [];
  for (const node of nodes.values()) {
    const parent = node.parent ? nodes.get(node.parent) : undefined;
    if (parent) parent.children!.push(node);
    else if (!node.parent) roots.push(node);
  }
  return roots;
}

export const getCategoryTree = (async () => buildTree(await getAllCategories(true)));

export function descendantIds(rootId: string, cats: CategoryDTO[]): string[] {
  const out = [rootId];
  const queue = [rootId];
  while (queue.length) {
    const id = queue.shift()!;
    for (const c of cats) if (c.parent === id) { out.push(c._id); queue.push(c._id); }
  }
  return out;
}

/** Resolve "/corporate-gifts/photo-products/photo-books" style paths. */
export async function resolveCategoryBySlugs(slugs: string[]) {
  const cats = await getAllCategories(true);
  let parent: string | null = null;
  let current: CategoryDTO | undefined;
  const trail: CategoryDTO[] = [];
  for (const s of slugs) {
    current = cats.find((c) => c.slug === s && c.parent === parent);
    if (!current) return null;
    trail.push(current);
    parent = current._id;
  }
  if (!current) return null;
  const children = cats.filter((c) => c.parent === current!._id);
  return { category: current, trail, children, all: cats };
}

/** The category id plus all ancestor ids — stored on products as categoryPath. */
export async function computeCategoryPath(categoryId: string) {
  await connectDB();
  const path: mongoose.Types.ObjectId[] = [];
  let cur = await Category.findById(categoryId).lean<{ _id: mongoose.Types.ObjectId; parent: mongoose.Types.ObjectId | null }>();
  let guard = 0;
  while (cur && guard++ < 10) {
    path.unshift(cur._id);
    cur = cur.parent
      ? await Category.findById(cur.parent).lean<{ _id: mongoose.Types.ObjectId; parent: mongoose.Types.ObjectId | null }>()
      : null;
  }
  return path;
}

// ---------------------------------------------------------------- Products

export type SortKey = "popular" | "newest" | "price_asc" | "price_desc" | "name";

export interface ProductQuery {
  categoryId?: string;
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  featured?: boolean;
  inStock?: boolean;
  sort?: SortKey;
  page?: number;
  limit?: number;
  includeInactive?: boolean;
}

const SORTS: Record<SortKey, Record<string, 1 | -1>> = {
  popular: { popularity: -1, createdAt: -1 },
  newest: { createdAt: -1 },
  price_asc: { startingPrice: 1 },
  price_desc: { startingPrice: -1 },
  name: { name: 1 },
};

export async function listProducts(query: ProductQuery = {}) {
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (!query.includeInactive) filter.isActive = true;
  if (query.categoryId && mongoose.isValidObjectId(query.categoryId)) {
    filter.categoryPath = new mongoose.Types.ObjectId(query.categoryId);
  }
  if (query.featured) filter.isFeatured = true;
  if (query.inStock) filter.inStock = true;
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q.trim().slice(0, 80)), "i");
    filter.$or = [{ name: rx }, { shortDescription: rx }, { tags: rx }, { sku: rx }];
  }
  const price: Record<string, number> = {};
  if (Number.isFinite(query.minPrice)) price.$gte = query.minPrice!;
  if (Number.isFinite(query.maxPrice)) price.$lte = query.maxPrice!;
  if (Object.keys(price).length) filter.startingPrice = price;

  const limit = Math.min(Math.max(query.limit ?? 24, 1), 100);
  const page = Math.max(query.page ?? 1, 1);
  const [items, total] = await Promise.all([
    Product.find(filter)
      .sort(SORTS[query.sort ?? "popular"] ?? SORTS.popular)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);
  return {
    items: await attachCategoryInfo(serialize<ProductDTO[]>(items)),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}

async function attachCategoryInfo(products: ProductDTO[]) {
  const cats = await getAllCategories(false);
  const byId = new Map(cats.map((c) => [c._id, c]));
  return products.map((p) => {
    const c = byId.get(p.category);
    return c
      ? { ...p, categoryInfo: { name: c.name, slug: c.slug, path: c.path!, icon: c.icon || "", color: c.color || "#e8f0fe" } }
      : p;
  });
}

export const getProductBySlug = (async (slug: string) => {
  await connectDB();
  const doc = await Product.findOne({ slug, isActive: true }).lean();
  if (!doc) return null;
  const [p] = await attachCategoryInfo([serialize<ProductDTO>(doc)]);
  return p;
});

export async function getRelatedProducts(product: ProductDTO, limit = 4) {
  await connectDB();
  const docs = await Product.find({
    isActive: true,
    _id: { $ne: product._id },
    categoryPath: product.categoryPath[product.categoryPath.length - 2] ?? product.category,
  })
    .sort({ popularity: -1 })
    .limit(limit)
    .lean();
  return attachCategoryInfo(serialize<ProductDTO[]>(docs));
}

/** Keep denormalised fields in sync whenever a product is created/updated. */
export async function deriveProductFields(input: {
  category: string;
  pricing: ProductDTO["pricing"];
  options: ProductDTO["options"];
}) {
  const categoryPath = await computeCategoryPath(input.category);
  if (!categoryPath.length) throw new Error("Category not found");
  return { categoryPath, startingPrice: startingPrice(input.pricing, input.options) };
}

/** Product names for enquiry-form suggestions. */
export const getProductNames = (async () => {
  await connectDB();
  const docs = await Product.find({ isActive: true }).select("name").sort({ name: 1 }).lean<{ name: string }[]>();
  return [...new Set(docs.map((d) => d.name))];
});

/** After a category moves to a new parent, rebuild categoryPath for every affected product. */
export async function refreshProductPathsUnder(categoryId: string) {
  await connectDB();
  const products = await Product.find({ categoryPath: categoryId }).select("_id category").lean<{ _id: string; category: string }[]>();
  for (const p of products) {
    const path = await computeCategoryPath(String(p.category));
    await Product.updateOne({ _id: p._id }, { $set: { categoryPath: path } });
  }
}

/** Flattened category tree for admin dropdowns. */
export async function getCategoryOptions() {
  const tree = buildTree(await getAllCategories(false));
  const out: { _id: string; label: string; depth: number }[] = [];
  const walk = (nodes: CategoryDTO[], depth: number) =>
    nodes.forEach((n) => {
      out.push({ _id: n._id, label: n.name, depth });
      walk(n.children ?? [], depth + 1);
    });
  walk(tree, 0);
  return out;
}
