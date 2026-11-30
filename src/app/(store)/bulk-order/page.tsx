import type { Metadata } from "next";
import { BadgePercent, Clock, Headphones, Truck } from "lucide-react";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { getProductNames } from "@/services/catalog";

export const metadata: Metadata = { title: "Bulk Order / Custom Quote" };

export default async function BulkOrderPage({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  const [names, sp] = await Promise.all([getProductNames(), searchParams]);
  const perks = [
    { icon: BadgePercent, title: "Volume pricing", text: "Better rates the more you order." },
    { icon: Clock, title: "Fast response", text: "Custom quotes within 2 working hours." },
    { icon: Headphones, title: "Dedicated manager", text: "One contact for your whole project." },
    { icon: Truck, title: "Scheduled delivery", text: "Split deliveries to multiple locations." },
  ];
  return (
    <div>
      <section className="bg-gradient-to-r from-navy-800 to-brand-500 text-white">
        <div className="container-x py-12">
          <Breadcrumbs items={[{ label: "Bulk Order / Custom Quote" }]} />
          <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">Bulk Order / Custom Quote</h1>
          <p className="mt-2 max-w-2xl text-lg text-white/85">Large quantities, special sizes, unusual materials or a full branding project — tell us what you need and we&apos;ll send a tailored quote.</p>
        </div>
      </section>
      <div className="container-x grid gap-10 py-10 lg:grid-cols-[1fr_2fr]">
        <ul className="space-y-4">
          {perks.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-50"><Icon className="h-5 w-5 text-accent-500" /></span>
              <div><p className="font-semibold">{title}</p><p className="text-sm text-ink-500">{text}</p></div>
            </li>
          ))}
        </ul>
        <EnquiryForm type="bulk" productOptions={names} defaultProduct={sp.product?.slice(0, 150) ?? ""} submitLabel="Request quote" />
      </div>
    </div>
  );
}
