import { z } from "zod";
import mongoose from "mongoose";
import { ok, parseBody, requireAdmin, route } from "@/lib/api";
import { Product } from "@/models";
import { round2, startingPrice } from "@/lib/pricing";

const schema = z.object({
  categoryId: z.string().regex(/^[a-f\d]{24}$/i).nullable(),
  field: z.enum(["basePrice", "discountPercent", "designFee", "setupFee"]),
  mode: z.enum(["percent", "set"]),
  value: z.coerce.number().min(-90).max(100000),
});

// Bulk price adjustments, e.g. "+5% base price on all Packaging".
export const POST = route(async (req: Request) => {
  await requireAdmin();
  const { categoryId, field, mode, value } = await parseBody(req, schema);
  const filter = categoryId ? { categoryPath: new mongoose.Types.ObjectId(categoryId) } : {};
  const products = await Product.find(filter);
  for (const p of products) {
    const current = Number(p.pricing[field]) || 0;
    let next = mode === "percent" ? current * (1 + value / 100) : value;
    if (field === "discountPercent") next = Math.min(90, Math.max(0, next));
    p.pricing[field] = round2(Math.max(0, next));
    p.startingPrice = startingPrice(p.toObject().pricing, p.toObject().options);
    await p.save();
  }
  return ok({ updated: products.length });
});
