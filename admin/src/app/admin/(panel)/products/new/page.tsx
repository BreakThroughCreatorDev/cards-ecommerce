import { ProductForm } from "@/components/admin/ProductForm";
import { getCategoryOptions } from "@/services/catalog";
import { getSettings } from "@/services/settings";

export const metadata = { title: "New product" };

export default async function NewProductPage() {
  const [categories, settings] = await Promise.all([getCategoryOptions(), getSettings()]);
  return <ProductForm categories={categories} currency={settings.currency} />;
}
