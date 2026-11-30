import { ok, parseBody, requireAdmin, route } from "@/lib/api";
import { categorySchema } from "@/lib/validation";
import { Category, Product } from "@/models";
import { HttpError } from "@/lib/api";

export const GET = route(async () => {
  await requireAdmin();
  const [cats, counts] = await Promise.all([
    Category.find().sort({ order: 1, name: 1 }).lean(),
    Product.aggregate([{ $group: { _id: "$category", n: { $sum: 1 } } }]),
  ]);
  const byCat = new Map(counts.map((c: { _id: unknown; n: number }) => [String(c._id), c.n]));
  return ok(cats.map((c) => ({ ...c, productCount: byCat.get(String(c._id)) ?? 0 })));
});

export const POST = route(async (req: Request) => {
  await requireAdmin();
  const data = await parseBody(req, categorySchema);
  if (data.parent && !(await Category.exists({ _id: data.parent }))) throw new HttpError(400, "Parent category not found");
  const cat = await Category.create(data);
  return ok(cat, 201);
});
