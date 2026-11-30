import Link from "next/link";
import { Glyph } from "@/components/ui/Glyph";
import { Suspense } from "react";
import { ProductCard } from "@/components/product/ProductCard";
import { FilterPanel, SortSelect } from "./ListingFilters";
import { listProducts, type SortKey } from "@/services/catalog";
import type { CategoryDTO } from "@/types";

export type SearchParams = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function parseListingParams(sp: SearchParams) {
  const num = (v?: string) => (v && !Number.isNaN(Number(v)) ? Number(v) : undefined);
  return {
    q: one(sp.q)?.slice(0, 80),
    sort: (one(sp.sort) as SortKey) || "popular",
    minPrice: num(one(sp.min)),
    maxPrice: num(one(sp.max)),
    featured: one(sp.featured) === "1",
    inStock: one(sp.instock) === "1",
    page: Math.max(1, num(one(sp.page)) ?? 1),
  };
}

/** Shared product grid with filters, sort and pagination for every listing page. */
export async function ProductListing({
  searchParams,
  categoryId,
  subcategories = [],
  currency,
  basePath,
  showSearch = false,
}: {
  searchParams: SearchParams;
  categoryId?: string;
  subcategories?: CategoryDTO[];
  currency: string;
  basePath: string;
  showSearch?: boolean;
}) {
  const query = parseListingParams(searchParams);
  const result = await listProducts({ ...query, categoryId, limit: 24 });

  const pageHref = (page: number) => {
    const p = new URLSearchParams();
    Object.entries(searchParams).forEach(([k, v]) => { const s = one(v); if (s && k !== "page") p.set(k, s); });
    if (page > 1) p.set("page", String(page));
    return `${basePath}${p.size ? `?${p}` : ""}`;
  };

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
      <aside className="space-y-8">
        {subcategories.length > 0 && (
          <div className="hidden lg:block">
            <p className="mb-2 text-sm font-semibold">Categories</p>
            <ul className="space-y-1">
              {subcategories.map((s) => (
                <li key={s._id}>
                  <Link href={s.path!} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ink-700 hover:bg-navy-50 hover:text-navy-700">
                    <Glyph value={s.icon} className="h-4 w-4 text-navy-600" /> {s.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Suspense>
          <FilterPanel currency={currency} showSearch={showSearch} />
        </Suspense>
      </aside>

      <div>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-500">
            {result.total} product{result.total === 1 ? "" : "s"}
            {query.q && <> for “<span className="font-semibold text-ink-900">{query.q}</span>”</>}
          </p>
          <Suspense>
            <SortSelect />
          </Suspense>
        </div>

        {result.items.length === 0 ? (
          <div className="card flex flex-col items-center py-16 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-navy-50 text-navy-600"><Glyph value="search" className="h-8 w-8" /></span>
            <p className="mt-4 font-semibold">No products match your filters</p>
            <p className="mt-1 text-sm text-ink-500">Try a different keyword, or ask us for a custom quote.</p>
            <Link href="/bulk-order" className="btn-primary mt-5">Request a Custom Quote</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {result.items.map((p) => <ProductCard key={p._id} product={p} currency={currency} />)}
          </div>
        )}

        {result.pages > 1 && (
          <nav className="mt-10 flex justify-center gap-1.5" aria-label="Pagination">
            {Array.from({ length: result.pages }, (_, i) => i + 1).map((n) => (
              <Link
                key={n}
                href={pageHref(n)}
                aria-current={n === result.page ? "page" : undefined}
                className={`flex h-9 min-w-9 items-center justify-center rounded-lg border px-3 text-sm font-medium ${n === result.page ? "border-navy-700 bg-navy-700 text-white" : "border-ink-300 hover:border-navy-700"}`}
              >
                {n}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
