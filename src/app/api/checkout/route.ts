import { ok, parseBody, route } from "@/lib/api";
import { rateLimit } from "@/lib/rateLimit";
import { checkoutSchema } from "@/lib/validation";
import { placeOrder } from "@/services/checkout";

export const POST = route(async (req: Request) => {
  rateLimit(req, "checkout", 10, 10 * 60_000);
  const input = await parseBody(req, checkoutSchema);
  const result = await placeOrder(input);
  return ok(result, 201);
});
