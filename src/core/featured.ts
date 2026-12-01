// Framework-neutral featured logic, shared by the storefront (src/services/featured.ts adds React's
// request cache on top) and the NestJS admin backend (admin/backend).
import { connectDB, serialize } from "@/lib/db";
import { FeaturedItem, Product } from "@/models";
import { getAllCategories } from "@/core/catalog";
import { resolveTile, toProductRef } from "@/lib/featuredStrip";
import type { FeaturedItemDTO, FeaturedProductRef, FeaturedTile, ProductDTO } from "@/types";

export const MAX_STRIP_TILES = 5;

/** Product references (for tile fallbacks) for the given ids, or for every product when omitted. */
export async function getFeaturedProductRefs(ids?: string[], includeInactive = false): Promise<FeaturedProductRef[]> {
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (ids) filter._id = { $in: ids };
  if (!includeInactive) filter.isActive = true;
  const [docs, cats] = await Promise.all([
    Product.find(filter).select("name slug images startingPrice pricing options category").sort({ name: 1 }).lean(),
    getAllCategories(false),
  ]);
  const byId = new Map(cats.map((c) => [c._id, c]));
  return serialize<ProductDTO[]>(docs).map((p) => {
    const c = byId.get(p.category);
    return toProductRef(c ? { ...p, categoryInfo: { name: c.name, slug: c.slug, path: c.path!, icon: c.icon || "", color: c.color || "#e8f0fe" } } : p);
  });
}

export async function getAllFeaturedItems(): Promise<FeaturedItemDTO[]> {
  await connectDB();
  return serialize<FeaturedItemDTO[]>(await FeaturedItem.find().sort({ order: 1, createdAt: 1 }).lean());
}

/**
 * Active tiles for the storefront, in admin order. Returns null when the admin hasn't set any up,
 * so the homepage can fall back to featured products automatically.
 */
export const getFeaturedTiles = (async (): Promise<FeaturedTile[] | null> => {
  await connectDB();
  const items = serialize<FeaturedItemDTO[]>(
    await FeaturedItem.find({ isActive: true }).sort({ order: 1, createdAt: 1 }).limit(MAX_STRIP_TILES).lean()
  );
  if (!items.length) return null;
  const ids = items.map((i) => i.product).filter((x): x is string => !!x);
  const refs = ids.length ? await getFeaturedProductRefs(ids) : [];
  const byId = new Map(refs.map((r) => [r._id, r]));
  // A tile linked to a product that's since been deactivated/deleted is hidden rather than left dangling.
  return items.filter((i) => !i.product || byId.has(i.product)).map((i) => resolveTile(i, i.product ? byId.get(i.product) : null));
});
