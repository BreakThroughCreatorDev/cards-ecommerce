import { HttpError, assertObjectId, ok, parseBody, requireAdmin, route } from "@/lib/api";
import { categorySchema } from "@/lib/validation";
import { Category, Product } from "@/models";
import { refreshProductPathsUnder } from "@/services/catalog";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = route(async (req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const data = await parseBody(req, categorySchema);
  const existing = await Category.findById(id);
  if (!existing) throw new HttpError(404, "Category not found");

  // Prevent cycles: the new parent can't be this category or one of its descendants.
  if (data.parent) {
    let cursor: string | null = data.parent;
    let guard = 0;
    while (cursor && guard++ < 20) {
      if (cursor === id) throw new HttpError(400, "A category can't be moved inside itself.");
      const parent: { parent: unknown } | null = await Category.findById(cursor).select("parent").lean<{ parent: unknown }>();
      if (!parent) throw new HttpError(400, "Parent category not found");
      cursor = parent.parent ? String(parent.parent) : null;
    }
  }
  const parentChanged = String(existing.parent ?? "") !== String(data.parent ?? "");
  Object.assign(existing, data);
  await existing.save();
  if (parentChanged) await refreshProductPathsUnder(id);
  return ok(existing);
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const [children, products] = await Promise.all([
    Category.countDocuments({ parent: id }),
    Product.countDocuments({ categoryPath: id }),
  ]);
  if (children) throw new HttpError(409, `Move or delete its ${children} subcategor${children > 1 ? "ies" : "y"} first.`);
  if (products) throw new HttpError(409, `${products} product(s) are assigned to this category. Reassign them first.`);
  await Category.deleteOne({ _id: id });
  return ok({ ok: true });
});
