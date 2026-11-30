import mongoose from "mongoose";
import { ok, route } from "@/lib/api";
import { rateLimit } from "@/lib/rateLimit";
import { DESIGN_MIME_TYPES, saveFile } from "@/lib/uploads";
import { Product } from "@/models";

// Customer design upload from a product page (PDF, PNG, JPG/JPEG).
export const POST = route(async (req: Request) => {
  rateLimit(req, "upload", 20, 10 * 60_000);
  const form = await req.formData();
  const productId = String(form.get("productId") ?? "");
  const product = mongoose.isValidObjectId(productId)
    ? await Product.findById(productId).select("name").lean<{ _id: unknown; name: string }>()
    : null;
  const saved = await saveFile(form.get("file") as File, {
    kind: "design",
    allowed: DESIGN_MIME_TYPES,
    meta: product ? { product: product._id, productName: product.name } : {},
  });
  return ok(saved, 201);
});
