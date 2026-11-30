import { notFound } from "next/navigation";
import mongoose from "mongoose";
import { ProductForm } from "@/components/admin/ProductForm";
import { connectDB, serialize } from "@/lib/db";
import { Product } from "@/models";
import { getCategoryOptions } from "@/services/catalog";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) notFound();
  await connectDB();
  const doc = await Product.findById(id).lean();
  if (!doc) notFound();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { categoryPath, startingPrice, createdAt, updatedAt, __v, rating, reviewCount, popularity, ...product } = serialize<Record<string, unknown>>(doc);
  const [categories, settings] = await Promise.all([getCategoryOptions(), getSettings()]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return <ProductForm product={product as any} categories={categories} currency={settings.currency} />;
}
