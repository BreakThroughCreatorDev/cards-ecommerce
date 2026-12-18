import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/ProductForm";
import { backend } from "@/lib/backend";
import type { SiteSettingsDTO } from "@/types";

export const metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  const doc = await backend<Record<string, unknown>>(`/products/${id}`);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { categoryPath, startingPrice, createdAt, updatedAt, __v, rating, reviewCount, popularity, ...product } = doc;
  const [categories, settings] = await Promise.all([backend<{ _id: string; label: string; depth: number }[]>("/categories/options"), backend<SiteSettingsDTO>("/settings")]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return <ProductForm product={product as any} categories={categories} currency={settings.currency} />;
}
