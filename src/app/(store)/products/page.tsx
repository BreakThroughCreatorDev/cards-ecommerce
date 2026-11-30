import type { Metadata } from "next";
import { Glyph } from "@/components/ui/Glyph";
import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ProductListing, type SearchParams } from "@/components/catalog/ProductListing";
import { getSettings } from "@/services/settings";
import { getCategoryTree } from "@/services/catalog";

export const metadata: Metadata = { title: "All Products" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [sp, settings, tree] = await Promise.all([searchParams, getSettings(), getCategoryTree()]);
  const q = typeof sp.q === "string" ? sp.q : "";
  return (
    <div className="container-x py-8">
      <Breadcrumbs items={[{ label: q ? "Search results" : "All Products" }]} />
      <h1 className="mt-4 text-3xl font-extrabold">{q ? `Search: ${q}` : "All Products"}</h1>
      <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto">
        {tree.map((c) => (
          <Link key={c._id} href={c.path!} className="flex shrink-0 items-center gap-2 rounded-full border border-ink-300 bg-white px-4 py-2 text-sm hover:border-navy-700 hover:text-navy-700">
            <Glyph value={c.icon} className="h-4 w-4 text-navy-600" /> {c.shortName || c.name}
          </Link>
        ))}
      </div>
      <ProductListing searchParams={sp} currency={settings.currency} basePath="/products" showSearch subcategories={tree} />
    </div>
  );
}
