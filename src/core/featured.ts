// Framework-neutral featured logic, shared by the storefront (src/services/featured.ts adds React's
// request cache on top) and the NestJS admin backend (admin/backend).
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, toDTOs } from "@/lib/db";
import { featuredItems, products } from "@/db/schema";
import { getAllCategories } from "@/core/catalog";
import { resolveTile, toProductRef } from "@/lib/featuredStrip";
import type { FeaturedItemDTO, FeaturedProductRef, FeaturedTile, ProductDTO } from "@/types";

export const MAX_STRIP_TILES = 5;

/** Product references (for tile fallbacks) for the given ids, or for every product when omitted. */
export async function getFeaturedProductRefs(ids?: string[], includeInactive = false): Promise<FeaturedProductRef[]> {
  if (ids && !ids.length) return [];
  const [rows, cats] = await Promise.all([
    db
      .select({
        id: products.id,
        name: products.name,
        slug: products.slug,
        images: products.images,
        startingPrice: products.startingPrice,
        pricing: products.pricing,
        options: products.options,
        category: products.category,
      })
      .from(products)
      .where(and(ids ? inArray(products.id, ids) : undefined, includeInactive ? undefined : eq(products.isActive, true)))
      .orderBy(asc(products.name)),
    getAllCategories(false),
  ]);
  const byId = new Map(cats.map((c) => [c._id, c]));
  return toDTOs<ProductDTO[]>(rows).map((p) => {
    const c = byId.get(p.category);
    return toProductRef(c ? { ...p, categoryInfo: { name: c.name, slug: c.slug, path: c.path!, icon: c.icon || "", color: c.color || "#e8f0fe" } } : p);
  });
}

export async function getAllFeaturedItems(): Promise<FeaturedItemDTO[]> {
  return toDTOs<FeaturedItemDTO[]>(
    await db.select().from(featuredItems).orderBy(asc(featuredItems.order), asc(featuredItems.createdAt))
  );
}

/**
 * Active tiles for the storefront, in admin order. Returns null when the admin hasn't set any up,
 * so the homepage can fall back to featured products automatically.
 */
export const getFeaturedTiles = (async (): Promise<FeaturedTile[] | null> => {
  const items = toDTOs<FeaturedItemDTO[]>(
    await db
      .select()
      .from(featuredItems)
      .where(eq(featuredItems.isActive, true))
      .orderBy(asc(featuredItems.order), asc(featuredItems.createdAt))
      .limit(MAX_STRIP_TILES)
  );
  if (!items.length) return null;
  const ids = items.map((i) => i.product).filter((x): x is string => !!x);
  const refs = ids.length ? await getFeaturedProductRefs(ids) : [];
  const byId = new Map(refs.map((r) => [r._id, r]));
  // A tile linked to a product that's since been deactivated/deleted is hidden rather than left dangling.
  return items.filter((i) => !i.product || byId.has(i.product)).map((i) => resolveTile(i, i.product ? byId.get(i.product) : null));
});
