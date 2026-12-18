import { eq } from "drizzle-orm";
import { ok, route } from "@/lib/api";
import { db, isId, normalizeId } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";
import { DESIGN_MIME_TYPES, saveFile } from "@/lib/uploads";
import { products } from "@/db/schema";

// Customer design upload from a product page (PDF, PNG, JPG/JPEG).
export const POST = route(async (req: Request) => {
  rateLimit(req, "upload", 20, 10 * 60_000);
  const form = await req.formData();
  const productId = normalizeId(String(form.get("productId") ?? ""));
  const [product] = isId(productId)
    ? await db.select({ id: products.id, name: products.name }).from(products).where(eq(products.id, productId)).limit(1)
    : [];
  const saved = await saveFile(form.get("file") as File, {
    kind: "design",
    allowed: DESIGN_MIME_TYPES,
    meta: product ? { product: product.id, productName: product.name } : {},
  });
  return ok(saved, 201);
});
