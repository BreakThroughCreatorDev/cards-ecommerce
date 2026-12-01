import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { ContentCrud } from "@/components/admin/ContentCrud";
import { PageEditor } from "@/components/admin/PageEditor";
import { FeaturedManager } from "@/components/admin/FeaturedManager";
import { FeaturedStripManager } from "@/components/admin/FeaturedStripManager";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { backend } from "@/lib/backend";
import type { FeaturedItemDTO, FeaturedProductRef, FeaturedStripHeader, SiteSettingsDTO } from "@/types";

export const metadata = { title: "Website Content" };

const TABS = [
  { key: "banners", label: "Homepage banners" },
  { key: "featured-strip", label: "Featured strip" },
  { key: "featured", label: "Featured products" },
  { key: "promotions", label: "Promotions" },
  { key: "testimonials", label: "Testimonials" },
  { key: "faqs", label: "FAQs" },
  { key: "pages", label: "Pages" },
  { key: "homepage", label: "Homepage sections" },
  { key: "company", label: "Contact & company" },
] as const;

export default async function ContentPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "banners" } = await searchParams;
  let body: React.ReactNode = null;
  if (tab === "banners" || tab === "promotions" || tab === "testimonials" || tab === "faqs") {
    const items = await backend<(Record<string, unknown> & { _id: string })[]>(`/content/${tab}`);
    const label = { banners: "banner", promotions: "promotion", testimonials: "testimonial", faqs: "FAQ" }[tab];
    body = <ContentCrud resource={tab} items={items} label={label} />;
  } else if (tab === "featured-strip") {
    const d = await backend<{ header: FeaturedStripHeader; items: FeaturedItemDTO[]; products: FeaturedProductRef[]; currency: string }>("/featured-strip");
    body = <FeaturedStripManager header={d.header} items={d.items} products={d.products} currency={d.currency} />;
  } else if (tab === "featured") {
    const rows = await backend<{ _id: string; name: string; category: string; isFeatured: boolean; isActive: boolean }[]>("/products/flags");
    body = <FeaturedManager products={rows} />;
  } else if (tab === "pages") {
    const pages = await backend<{ slug: string; title: string; intro: string; body: string; seoDescription: string }[]>("/pages");
    body = <PageEditor pages={pages} />;
  } else if (tab === "homepage" || tab === "company") {
    const settings = await backend<SiteSettingsDTO>("/settings");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    body = <SettingsForm initial={settings as any} sections={tab === "homepage" ? ["homepage"] : ["contact"]} />;
  }

  return (
    <div>
      <PageHeader title="Website Content" description="Everything shown on the storefront homepage and information pages." />
      <div className="no-scrollbar mb-6 flex gap-1 overflow-x-auto border-b">
        {TABS.map((t) => (
          <Link key={t.key} href={`/admin/content?tab=${t.key}`} className={`border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap ${tab === t.key ? "border-navy-700 text-navy-700" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
            {t.label}
          </Link>
        ))}
      </div>
      {body}
    </div>
  );
}
