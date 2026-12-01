import { ProductForm } from "@/components/admin/ProductForm";
import { backend } from "@/lib/backend";
import type { SiteSettingsDTO } from "@/types";

export const metadata = { title: "New product" };

export default async function NewProductPage() {
  const [categories, settings] = await Promise.all([backend<{ _id: string; label: string; depth: number }[]>("/categories/options"), backend<SiteSettingsDTO>("/settings")]);
  return <ProductForm categories={categories} currency={settings.currency} />;
}
