import { ok, route } from "@/lib/api";
import { listProducts, type SortKey } from "@/services/catalog";

// Public product search/listing API: /api/products?q=&category=&sort=&page=&limit=
export const GET = route(async (req: Request) => {
  const sp = new URL(req.url).searchParams;
  const num = (k: string) => (sp.get(k) && !Number.isNaN(Number(sp.get(k))) ? Number(sp.get(k)) : undefined);
  const result = await listProducts({
    q: sp.get("q") ?? undefined,
    categoryId: sp.get("category") ?? undefined,
    sort: (sp.get("sort") as SortKey) ?? undefined,
    minPrice: num("min"),
    maxPrice: num("max"),
    featured: sp.get("featured") === "1",
    page: num("page"),
    limit: num("limit"),
  });
  return ok(result);
});
