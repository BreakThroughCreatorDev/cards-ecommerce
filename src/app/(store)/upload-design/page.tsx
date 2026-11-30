import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ProductCard } from "@/components/product/ProductCard";
import { listProducts } from "@/services/catalog";
import { getSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Upload Your Design" };

/** Entry point for the header "Upload Design" CTA: pick a product, then upload on its page. */
export default async function UploadDesignPage() {
  const [settings, popular] = await Promise.all([getSettings(), listProducts({ sort: "popular", limit: 12 })]);
  const steps = [
    ["1", "Choose a product", "Pick what you'd like printed below or from the menu."],
    ["2", "Set options & upload", "Select size, material, finish and quantity, then upload your PDF, PNG or JPG."],
    ["3", "Approve your proof", "We check your file for free and send a proof before printing."],
  ];
  return (
    <div className="container-x py-8">
      <Breadcrumbs items={[{ label: "Upload Design" }]} />
      <h1 className="mt-4 text-3xl font-extrabold">Upload your design</h1>
      <p className="mt-2 max-w-2xl text-ink-700">Already have artwork? Choose the product, configure it and upload your file — the price updates live as you go.</p>
      <ol className="mt-8 grid gap-4 md:grid-cols-3">
        {steps.map(([n, t, d]) => (
          <li key={n} className="card flex gap-4 p-5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy-700 font-bold text-white">{n}</span>
            <div><p className="font-semibold">{t}</p><p className="text-sm text-ink-500">{d}</p></div>
          </li>
        ))}
      </ol>
      <h2 className="mt-12 mb-5 text-2xl font-bold">Popular products</h2>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {popular.items.map((p) => <ProductCard key={p._id} product={p} currency={settings.currency} />)}
      </div>
      <div className="mt-10 rounded-2xl bg-accent-50 p-6 text-center">
        <p className="font-semibold">Not sure which product fits your design?</p>
        <p className="mt-1 text-sm text-ink-700">Send it to us with your requirements and we&apos;ll recommend the best option.</p>
        <Link href="/bulk-order" className="btn-primary mt-4">Send design for a quote</Link>
      </div>
    </div>
  );
}
