import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/ui";
import { ProductTable } from "@/components/admin/ProductTable";
import { AdminSearchBar } from "@/components/admin/AdminSearchBar";
import { backend } from "@/lib/backend";
import type { ProductDTO, SiteSettingsDTO } from "@/types";

export const metadata = { title: "Products" };

export default async function AdminProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [result, categories, settings] = await Promise.all([
    backend<{ items: ProductDTO[]; total: number; page: number; pages: number }>("/products", { q: sp.q, category: sp.category, page: sp.page, featured: sp.featured, limit: "50", sort: "newest" }),
    backend<{ _id: string; label: string; depth: number }[]>("/categories/options"),
    backend<SiteSettingsDTO>("/settings"),
  ]);
  return (
    <div>
      <PageHeader
        title="Products"
        description={`${result.total} product${result.total === 1 ? "" : "s"}`}
        actions={<Link href="/admin/products/new" className="btn-navy"><Plus className="h-4 w-4" /> Add product</Link>}
      />
      <AdminSearchBar
        placeholder="Search by name, SKU or tag…"
        filters={[
          { name: "category", label: "All categories", options: categories.map((c) => ({ value: c._id, label: `${"— ".repeat(c.depth)}${c.label}` })) },
          { name: "featured", label: "All products", options: [{ value: "1", label: "Featured only" }] },
        ]}
      />
      <ProductTable products={result.items} currency={settings.currency} />
      {result.pages > 1 && (
        <div className="mt-4 flex gap-1.5">
          {Array.from({ length: result.pages }, (_, i) => i + 1).map((n) => {
            const p = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]);
            p.set("page", String(n));
            return <Link key={n} href={`/admin/products?${p}`} className={`rounded-md border px-3 py-1.5 text-sm ${n === result.page ? "bg-navy-700 text-white" : "bg-white"}`}>{n}</Link>;
          })}
        </div>
      )}
    </div>
  );
}
