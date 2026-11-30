import { HttpError, ok, route } from "@/lib/api";
import { getProductBySlug } from "@/services/catalog";

export const GET = route(async (_req: Request, { params }: { params: Promise<{ slug: string }> }) => {
  const product = await getProductBySlug((await params).slug);
  if (!product) throw new HttpError(404, "Product not found");
  return ok(product);
});
