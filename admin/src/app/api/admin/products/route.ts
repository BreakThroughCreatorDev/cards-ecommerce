import { HttpError, ok, parseBody, requireAdmin, route } from "@/lib/api";
import { productSchema } from "@/lib/validation";
import { Product } from "@/models";
import { deriveProductFields, listProducts } from "@/services/catalog";

export const GET = route(async (req: Request) => {
  await requireAdmin();
  const sp = new URL(req.url).searchParams;
  return ok(
    await listProducts({
      q: sp.get("q") ?? undefined,
      categoryId: sp.get("category") ?? undefined,
      page: Number(sp.get("page")) || 1,
      limit: 50,
      sort: "newest",
      includeInactive: true,
    })
  );
});

export const POST = route(async (req: Request) => {
  await requireAdmin();
  const data = await parseBody(req, productSchema);
  const derived = await deriveProductFields(data).catch(() => {
    throw new HttpError(400, "Selected category does not exist");
  });
  const product = await Product.create({ ...data, ...derived });
  return ok({ _id: String(product._id), slug: product.slug }, 201);
});
