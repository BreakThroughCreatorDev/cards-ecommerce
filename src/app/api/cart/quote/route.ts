import { z } from "zod";
import { ok, parseBody, route } from "@/lib/api";
import { cartLineSchema } from "@/lib/validation";
import { quoteCart } from "@/services/checkout";

const schema = z.object({
  items: z.array(cartLineSchema).max(50),
  shippingMethod: z.enum(["standard", "express"]).default("standard"),
});

// Server-authoritative cart pricing used by the cart and checkout pages.
export const POST = route(async (req: Request) => {
  const { items, shippingMethod } = await parseBody(req, schema);
  const { lines, totals, currency } = await quoteCart(items, shippingMethod);
  return ok({
    currency,
    totals,
    lines: lines.map((l) => ({ unitPrice: l.unitPrice, total: l.total, errors: l.errors })),
  });
});
