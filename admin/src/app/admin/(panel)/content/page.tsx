import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { ContentCrud } from "@/components/admin/ContentCrud";
import { PageEditor } from "@/components/admin/PageEditor";
import { FeaturedManager } from "@/components/admin/FeaturedManager";
import { FeaturedStripManager } from "@/components/admin/FeaturedStripManager";
import { getAllFeaturedItems, getFeaturedProductRefs } from "@/services/featured";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { connectDB, serialize } from "@/lib/db";
import { Banner, Faq, Page, Product, Promotion, Testimonial } from "@/models";
import { getAllCategories } from "@/services/catalog";
import { getSettings } from "@/services/settings";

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

const PAGE_SLUGS = ["about", "design-services", "privacy-policy", "terms-and-conditions"];

export default async function ContentPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "banners" } = await searchParams;
  await connectDB();

  let body: React.ReactNode = null;
  if (tab === "banners" || tab === "promotions" || tab === "testimonials" || tab === "faqs") {
    const model = { banners: Banner, promotions: Promotion, testimonials: Testimonial, faqs: Faq }[tab];
    const items = serialize<(Record<string, unknown> & { _id: string })[]>(await model.find().sort(tab === "faqs" ? { group: 1, order: 1 } : { order: 1 }).lean());
    const label = { banners: "banner", promotions: "promotion", testimonials: "testimonial", faqs: "FAQ" }[tab];
    body = <ContentCrud resource={tab} items={items} label={label} />;
  } else if (tab === "featured-strip") {
    const [settings, items, products] = await Promise.all([getSettings(), getAllFeaturedItems(), getFeaturedProductRefs()]);
    body = <FeaturedStripManager header={settings.featuredStrip} items={items} products={products} currency={settings.currency} />;
  } else if (tab === "featured") {
    const [products, cats] = await Promise.all([Product.find().select("name category isFeatured isActive").sort({ name: 1 }).lean(), getAllCategories(false)]);
    const rows = serialize<{ _id: string; name: string; category: string; isFeatured: boolean; isActive: boolean }[]>(products).map((p) => ({
      ...p,
      category: cats.find((c) => c._id === p.category)?.name ?? "",
    }));
    body = <FeaturedManager products={rows} />;
  } else if (tab === "pages") {
    const pages = serialize<{ slug: string; title: string; intro: string; body: string; seoDescription: string }[]>(await Page.find({ slug: { $in: PAGE_SLUGS } }).lean());
    const ordered = PAGE_SLUGS.map((slug) => pages.find((p) => p.slug === slug) ?? { slug, title: slug.replace(/-/g, " "), intro: "", body: "", seoDescription: "" });
    body = <PageEditor pages={ordered} />;
  } else if (tab === "homepage" || tab === "company") {
    const settings = await getSettings();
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
