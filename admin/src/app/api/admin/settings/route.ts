import { ok, parseBody, requireAdmin, route } from "@/lib/api";
import { settingsSchema } from "@/lib/validation";
import { SiteSettings } from "@/models";

export const PUT = route(async (req: Request) => {
  await requireAdmin();
  const data = await parseBody(req, settingsSchema);
  await SiteSettings.findOneAndUpdate({ key: "main" }, { ...data, key: "main" }, { upsert: true, runValidators: true });
  return ok({ ok: true });
});
