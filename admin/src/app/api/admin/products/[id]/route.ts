import { z } from "zod";
import { HttpError, assertObjectId, ok, parseBody, requireAdmin, route } from "@/lib/api";
import { optionGroupSchema, pricingSchema, productSchema } from "@/lib/validation";
import { Product } from "@/models";
import { deriveProductFields } from "@/services/catalog";
import { startingPrice } from "@/lib/pricing";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (_req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const p = await Product.findById(id).lean();
  if (!p) throw new HttpError(404, "Product not found");
  return ok(p);
});

export const PUT = route(async (req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const data = await parseBody(req, productSchema);
  const derived = await deriveProductFields(data).catch(() => {
    throw new HttpError(400, "Selected category does not exist");
  });
  const p = await Product.findByIdAndUpdate(id, { ...data, ...derived }, { new: true, runValidators: true });
  if (!p) throw new HttpError(404, "Product not found");
  return ok({ _id: String(p._id), slug: p.slug });
});

// Partial updates from list toggles and the Pricing manager.
const patchSchema = z
  .object({
    isFeatured: z.boolean(),
    isActive: z.boolean(),
    inStock: z.boolean(),
    pricing: pricingSchema,
    options: z.array(optionGroupSchema),
  })
  .partial();

export const PATCH = route(async (req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const patch = await parseBody(req, patchSchema);
  const p = await Product.findById(id);
  if (!p) throw new HttpError(404, "Product not found");
  if (patch.options) {
    const keys = patch.options.map((o) => o.key);
    if (new Set(keys).size !== keys.length) throw new HttpError(422, "Option keys must be unique");
  }
  Object.assign(p, patch);
  if (patch.pricing || patch.options) {
    const plain = p.toObject();
    p.startingPrice = startingPrice(plain.pricing, plain.options);
  }
  await p.save();
  return ok({ ok: true, startingPrice: p.startingPrice });
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  // Orders keep their own copy of product name/price, so deleting is safe.
  await Product.deleteOne({ _id: id });
  return ok({ ok: true });
});
