import { CategoryManager } from "@/components/admin/CategoryManager";
import { backend } from "@/lib/backend";
import type { CategoryDTO } from "@/types";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const data = await backend<(CategoryDTO & { productCount: number })[]>("/categories");
  return <CategoryManager initial={data} />;
}
