import { ok, parseBody, requireAdmin, route } from "@/lib/api";
import { featuredStripSchema } from "@/lib/validation";
import { SiteSettings } from "@/models";

// Saves only the intro card of the homepage featured strip, leaving other settings untouched.
export const PUT = route(async (req: Request) => {
  await requireAdmin();
  const data = await parseBody(req, featuredStripSchema);
  await SiteSettings.findOneAndUpdate({ key: "main" }, { $set: { featuredStrip: data } }, { upsert: true, runValidators: true });
  return ok({ ok: true });
});
