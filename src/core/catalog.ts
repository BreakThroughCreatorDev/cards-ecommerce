// Framework-neutral catalog logic, shared by the storefront (src/services/catalog.ts adds React's
// request cache on top) and the NestJS admin backend (admin/backend).
import { and, arrayContains, asc, desc, eq, gte, ilike, lte, ne, or, sql, count, type SQL } from "drizzle-orm";
import { db, isId, likeContains, toDTO, toDTOs } from "@/lib/db";
import { categories, products } from "@/db/schema";
import { startingPrice } from "@/lib/pricing";
import type { CategoryDTO, ProductDTO } from "@/types";

// ---------------------------------------------------------------- Categories

export const getAllCategories = (async (activeOnly = true): Promise<CategoryDTO[]> => {
  const rows = await db
    .select()
    .from(categories)
    .where(activeOnly ? eq(categories.isActive, true) : undefined)
    .orderBy(asc(categories.order), asc(categories.name));
  const cats = toDTOs<CategoryDTO[]>(rows);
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

/** The category id plus all ancestor ids (root first) — stored on products as categoryPath. */
export async function computeCategoryPath(categoryId: string): Promise<string[]> {
  if (!isId(categoryId)) return [];
  const rows = await db.execute<{ id: string }>(sql`
    with recursive up(id, parent, depth) as (
      select id, parent, 0 from ${categories} where id = ${categoryId}
      union all
      select c.id, c.parent, up.depth + 1 from ${categories} c join up on c.id = up.parent where up.depth < 10
    )
    select id from up order by depth desc`);
  return rows.rows.map((r) => r.id);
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

const SORTS: Record<SortKey, SQL[]> = {
  popular: [desc(products.popularity), desc(products.createdAt)],
  newest: [desc(products.createdAt)],
  price_asc: [asc(products.startingPrice)],
  price_desc: [desc(products.startingPrice)],
  name: [asc(products.name)],
};

/** Products whose category is this one or any of its subcategories. */
export const inCategory = (categoryId: string) => arrayContains(products.categoryPath, [categoryId]);

export async function listProducts(query: ProductQuery = {}) {
  const where: (SQL | undefined)[] = [];
  if (!query.includeInactive) where.push(eq(products.isActive, true));
  if (query.categoryId && isId(query.categoryId)) where.push(inCategory(query.categoryId));
  if (query.featured) where.push(eq(products.isFeatured, true));
  if (query.inStock) where.push(eq(products.inStock, true));
  if (query.q?.trim()) {
    const pattern = likeContains(query.q.trim().slice(0, 80));
    where.push(
      or(
        ilike(products.name, pattern),
        ilike(products.shortDescription, pattern),
        ilike(products.sku, pattern),
        sql`array_to_string(${products.tags}, ' ') ilike ${pattern}`
      )
    );
  }
  if (Number.isFinite(query.minPrice)) where.push(gte(products.startingPrice, query.minPrice!));
  if (Number.isFinite(query.maxPrice)) where.push(lte(products.startingPrice, query.maxPrice!));
  const filter = and(...where);

  const limit = Math.min(Math.max(query.limit ?? 24, 1), 100);
  const page = Math.max(query.page ?? 1, 1);
  const [items, [{ total }]] = await Promise.all([
    db
      .select()
      .from(products)
      .where(filter)
      .orderBy(...(SORTS[query.sort ?? "popular"] ?? SORTS.popular), asc(products.id))
      .offset((page - 1) * limit)
      .limit(limit),
    db.select({ total: count() }).from(products).where(filter),
  ]);
  return {
    items: await attachCategoryInfo(toDTOs<ProductDTO[]>(items)),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}

async function attachCategoryInfo(list: ProductDTO[]) {
  const cats = await getAllCategories(false);
  const byId = new Map(cats.map((c) => [c._id, c]));
  return list.map((p) => {
    const c = byId.get(p.category);
    return c
      ? { ...p, categoryInfo: { name: c.name, slug: c.slug, path: c.path!, icon: c.icon || "", color: c.color || "#e8f0fe" } }
      : p;
  });
}

export const getProductBySlug = (async (slug: string) => {
  const [row] = await db
    .select()
    .from(products)
    .where(and(eq(products.slug, slug), eq(products.isActive, true)))
    .limit(1);
  const doc = toDTO<ProductDTO>(row);
  if (!doc) return null;
  const [p] = await attachCategoryInfo([doc]);
  return p;
});

export async function getRelatedProducts(product: ProductDTO, limit = 4) {
  const categoryId = product.categoryPath[product.categoryPath.length - 2] ?? product.category;
  const rows = await db
    .select()
    .from(products)
    .where(and(eq(products.isActive, true), ne(products.id, product._id), inCategory(categoryId)))
    .orderBy(desc(products.popularity), asc(products.id))
    .limit(limit);
  return attachCategoryInfo(toDTOs<ProductDTO[]>(rows));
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
  const rows = await db
    .selectDistinct({ name: products.name })
    .from(products)
    .where(eq(products.isActive, true))
    .orderBy(asc(products.name));
  return rows.map((r) => r.name);
});

/** After a category moves to a new parent, rebuild categoryPath for every affected product. */
export async function refreshProductPathsUnder(categoryId: string) {
  const rows = await db
    .select({ id: products.id, category: products.category })
    .from(products)
    .where(inCategory(categoryId));
  for (const p of rows) {
    const path = await computeCategoryPath(p.category);
    await db.update(products).set({ categoryPath: path }).where(eq(products.id, p.id));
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
