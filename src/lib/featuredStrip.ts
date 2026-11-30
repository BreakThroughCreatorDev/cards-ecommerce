// Turns stored featured-strip items into render-ready tiles. Shared by the storefront and the
// admin live preview, so both always show exactly the same thing.
import type { FeaturedItemDTO, FeaturedProductRef, FeaturedTile, ProductDTO } from "@/types";

export function unitFor(minQuantity: number): string {
  return minQuantity > 1 ? `${minQuantity} pcs` : "pc";
}

/** "Matte · Gloss · UV" from the first option group with real choices. */
export function optionsLabel(p: Pick<ProductDTO, "options">): string {
  const g = p.options?.find((x) => x.choices.length > 1);
  return g ? g.choices.slice(0, 3).map((c) => c.label).join(" · ") : "";
}

export function toProductRef(p: ProductDTO): FeaturedProductRef {
  return {
    _id: p._id,
    name: p.name,
    slug: p.slug,
    image: p.images?.[0] ?? "",
    startingPrice: p.startingPrice ?? 0,
    minQuantity: p.pricing?.minQuantity || 1,
    optionsLabel: optionsLabel(p),
    categoryName: p.categoryInfo?.name ?? "",
    icon: p.categoryInfo?.icon ?? "",
    color: p.categoryInfo?.color ?? "#e8f0fe",
  };
}

export function resolveTile(item: FeaturedItemDTO, product?: FeaturedProductRef | null): FeaturedTile {
  const p = product ?? null;
  return {
    id: item._id,
    title: item.title || p?.name || "Untitled",
    subtitle: item.subtitle || p?.categoryName || p?.optionsLabel || "",
    image: item.image || p?.image || "",
    badge: item.badge,
    price: item.price ?? (p ? p.startingPrice : null),
    unit: item.unitLabel || (p ? unitFor(p.minQuantity) : ""),
    href: item.link || (p ? `/product/${p.slug}` : "/products"),
    icon: p?.icon || "printer",
    color: p?.color || "#e8f0fe",
  };
}

/** Used when the admin hasn't added any tiles yet: build them straight from products. */
export function tilesFromProducts(products: ProductDTO[]): FeaturedTile[] {
  const top = Math.max(0, ...products.map((p) => p.popularity));
  return products.map((p) => {
    const ref = toProductRef(p);
    let badge = "";
    if (p.popularity > 0 && p.popularity === top) badge = "Bestseller";
    else if (p.pricing.discountPercent > 0) badge = `${p.pricing.discountPercent}% off`;
    return resolveTile(
      { _id: p._id, product: p._id, title: "", subtitle: "", image: "", badge, price: null, unitLabel: "", link: "", order: 0, isActive: true },
      ref
    );
  });
}
