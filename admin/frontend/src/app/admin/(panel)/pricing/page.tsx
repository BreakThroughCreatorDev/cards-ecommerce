import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { AdminSearchBar } from "@/components/admin/AdminSearchBar";
import { PricingManager } from "@/components/admin/PricingManager";
import { backend } from "@/lib/backend";
import type { ProductDTO, SiteSettingsDTO } from "@/types";
import { formatPrice } from "@/utils/format";

export const metadata = { title: "Pricing" };

export default async function PricingPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [result, categories, settings] = await Promise.all([
    backend<{ items: ProductDTO[]; total: number; page: number; pages: number }>("/products", { q: sp.q, category: sp.category, limit: "100", sort: "name" }),
    backend<{ _id: string; label: string; depth: number }[]>("/categories/options"),
    backend<SiteSettingsDTO>("/settings"),
  ]);
  const s = settings.shipping;
  return (
    <div>
      <PageHeader
        title="Pricing Management"
        description="Base prices, quantity discounts, size/material/finish charges, apparel customisation charges, discounts and minimum quantities."
      />
      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <div className="admin-card">
          <p className="admin-label">Delivery</p>
          <p className="text-sm">Standard {formatPrice(s.standardCharge, settings.currency)} · Express {formatPrice(s.expressCharge, settings.currency)}</p>
          <p className="text-sm text-gray-500">Free standard delivery over {formatPrice(s.freeThreshold, settings.currency)}</p>
        </div>
        <div className="admin-card">
          <p className="admin-label">Tax</p>
          <p className="text-sm">{settings.tax.label} {settings.tax.rate}% ({settings.tax.inclusive ? "included in prices" : "added at checkout"})</p>
        </div>
        <div className="admin-card flex items-center justify-between">
          <p className="text-sm text-gray-600">Delivery & tax are configured in Settings.</p>
          <Link href="/admin/settings#shipping" className="btn-outline !px-3 !py-1.5">Edit</Link>
        </div>
      </div>
      <AdminSearchBar
        placeholder="Search products…"
        filters={[{ name: "category", label: "All categories", options: categories.map((c) => ({ value: c._id, label: `${"— ".repeat(c.depth)}${c.label}` })) }]}
      />
      <PricingManager products={result.items} categories={categories} currency={settings.currency} />
    </div>
  );
}
