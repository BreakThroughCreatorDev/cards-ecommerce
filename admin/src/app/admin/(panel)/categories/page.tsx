import { CategoryManager } from "@/components/admin/CategoryManager";
import { connectDB, serialize } from "@/lib/db";
import { Category, Product } from "@/models";
import type { CategoryDTO } from "@/types";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  await connectDB();
  const [cats, counts] = await Promise.all([
    Category.find().sort({ order: 1, name: 1 }).lean(),
    Product.aggregate([{ $unwind: "$categoryPath" }, { $group: { _id: "$categoryPath", n: { $sum: 1 } } }]),
  ]);
  const byCat = new Map(counts.map((c: { _id: unknown; n: number }) => [String(c._id), c.n]));
  const data = serialize<CategoryDTO[]>(cats).map((c) => ({ ...c, parent: c.parent ?? null, productCount: byCat.get(c._id) ?? 0 }));
  return <CategoryManager initial={data} />;
}
