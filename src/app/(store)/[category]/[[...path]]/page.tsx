/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { Glyph } from "@/components/ui/Glyph";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ProductListing, type SearchParams } from "@/components/catalog/ProductListing";
import { getSettings } from "@/services/settings";
import { resolveCategoryBySlugs } from "@/services/catalog";

type Params = Promise<{ category: string; path?: string[] }>;

async function resolve(params: Params) {
  const { category, path = [] } = await params;
  if (path.length > 4) return null;
  return resolveCategoryBySlugs([category, ...path].map((s) => decodeURIComponent(s).toLowerCase()));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const r = await resolve(params);
  if (!r) return { title: "Not found" };
  return { title: r.category.name, description: r.category.description };
}

/** Category + subcategory pages, e.g. /stationery-printing and /corporate-gifts/photo-products/photo-books */
export default async function CategoryPage({ params, searchParams }: { params: Params; searchParams: Promise<SearchParams> }) {
  const [r, sp, settings] = await Promise.all([resolve(params), searchParams, getSettings()]);
  if (!r) notFound();
  const { category, trail, children } = r;
  const root = trail[0];

  return (
    <div>
      <section style={{ background: root.color }} className="border-b border-black/5">
        <div className="container-x py-8">
          <Breadcrumbs items={trail.map((c) => ({ label: c.name, href: c.path }))} />
          <div className="mt-5 flex items-center gap-5">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white text-4xl shadow-sm" aria-hidden>
              {category.image ? <img src={category.image} alt="" className="h-full w-full rounded-2xl object-cover" /> : <Glyph value={category.icon} className="h-8 w-8 text-navy-600" />}
            </span>
            <div>
              <h1 className="text-3xl font-extrabold">{category.name}</h1>
              {category.description && <p className="mt-1 max-w-2xl text-ink-700">{category.description}</p>}
            </div>
          </div>
          {children.length > 0 && (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {children.map((c) => (
                <Link key={c._id} href={c.path!} className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-3 text-sm font-medium shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-600"><Glyph value={c.icon} /></span>
                  <span className="leading-tight">{c.name}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
      <div className="container-x pb-8">
        <ProductListing
          searchParams={sp}
          categoryId={category._id}
          subcategories={children}
          currency={settings.currency}
          basePath={category.path!}
        />
      </div>
    </div>
  );
}
