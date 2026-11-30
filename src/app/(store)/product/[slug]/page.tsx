import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronDown, ShieldCheck, Star, Truck, Palette } from "lucide-react";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductConfigurator } from "@/components/product/ProductConfigurator";
import { ProductCard } from "@/components/product/ProductCard";
import { getAllCategories, getProductBySlug, getRelatedProducts } from "@/services/catalog";
import { getSettings } from "@/services/settings";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await getProductBySlug((await params).slug);
  return p ? { title: p.name, description: p.shortDescription } : { title: "Product not found" };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const [settings, cats, related] = await Promise.all([getSettings(), getAllCategories(), getRelatedProducts(product)]);
  const trail = product.categoryPath.map((id) => cats.find((c) => c._id === id)).filter(Boolean) as typeof cats;

  return (
    <div className="container-x py-8">
      <Breadcrumbs items={[...trail.map((c) => ({ label: c.name, href: c.path })), { label: product.name }]} />

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_1.05fr]">
        <div className="lg:sticky lg:top-44 lg:self-start">
          <ProductGallery images={product.images} name={product.name} icon={product.categoryInfo?.icon} color={product.categoryInfo?.color} />
          <ul className="mt-5 grid grid-cols-3 gap-3 text-center text-xs text-ink-700">
            <li className="rounded-xl bg-surface p-3"><ShieldCheck className="mx-auto mb-1 h-5 w-5 text-navy-700" />Free file check</li>
            <li className="rounded-xl bg-surface p-3"><Palette className="mx-auto mb-1 h-5 w-5 text-navy-700" />Proof before print</li>
            <li className="rounded-xl bg-surface p-3"><Truck className="mx-auto mb-1 h-5 w-5 text-navy-700" />{settings.shipping.freeThreshold > 0 ? `Free delivery ${settings.currency} ${settings.shipping.freeThreshold}+` : "Fast delivery"}</li>
          </ul>
        </div>

        <div>
          {product.categoryInfo && <p className="text-sm font-medium text-brand-600">{product.categoryInfo.name}</p>}
          <h1 className="mt-1 text-3xl font-extrabold">{product.name}</h1>
          {product.rating > 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-500">
              <Star className="h-4 w-4 fill-sun-400 text-sun-400" />
              <span className="font-semibold text-ink-900">{product.rating.toFixed(1)}</span> · {product.reviewCount} reviews
              {product.sku && <span className="ml-2 text-xs">SKU {product.sku}</span>}
            </p>
          )}
          <p className="mt-3 text-ink-700">{product.shortDescription}</p>
          <div className="mt-6 border-t pt-6">
            <Suspense>
              <ProductConfigurator product={product} />
            </Suspense>
          </div>
        </div>
      </div>

      {/* Details */}
      <div className="mt-14 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="text-xl font-bold">Description</h2>
          <div className="mt-3 space-y-3 leading-relaxed text-ink-700">
            {product.description.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
          </div>
          {product.faqs.length > 0 && (
            <>
              <h2 className="mt-10 text-xl font-bold">FAQs</h2>
              <div className="mt-3 divide-y rounded-2xl border">
                {product.faqs.map((f, i) => (
                  <details key={i} className="group p-4">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
                      {f.question}
                      <ChevronDown className="h-4 w-4 shrink-0 transition group-open:rotate-180" />
                    </summary>
                    <p className="mt-2 text-sm text-ink-700">{f.answer}</p>
                  </details>
                ))}
              </div>
            </>
          )}
        </section>
        <aside>
          {product.specifications.length > 0 && (
            <>
              <h2 className="text-xl font-bold">Specifications</h2>
              <table className="mt-3 w-full overflow-hidden rounded-2xl border text-sm">
                <tbody>
                  {product.specifications.map((s, i) => (
                    <tr key={i} className="border-b last:border-0 odd:bg-surface">
                      <th className="w-2/5 px-4 py-2.5 text-left font-medium text-ink-500">{s.label}</th>
                      <td className="px-4 py-2.5">{s.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          <div className="mt-6 rounded-2xl bg-navy-50 p-5">
            <p className="font-semibold">Delivery time</p>
            <p className="mt-1 text-sm text-ink-700">
              Production: {product.deliveryTime.minDays}–{product.deliveryTime.maxDays} working days.
              {settings.shipping.standardDays && <> Standard delivery: {settings.shipping.standardDays}.</>}
              {settings.shipping.expressDays && <> Express: {settings.shipping.expressDays}.</>}
            </p>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-5 text-2xl font-bold">You may also like</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.map((p) => <ProductCard key={p._id} product={p} currency={settings.currency} />)}
          </div>
        </section>
      )}
    </div>
  );
}
