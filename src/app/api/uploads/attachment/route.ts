import { ok, route } from "@/lib/api";
import { rateLimit } from "@/lib/rateLimit";
import { DESIGN_MIME_TYPES, saveFile } from "@/lib/uploads";

// Attachments for bulk / design-service enquiries.
export const POST = route(async (req: Request) => {
  rateLimit(req, "upload", 20, 10 * 60_000);
  const form = await req.formData();
  const saved = await saveFile(form.get("file") as File, { kind: "attachment", allowed: DESIGN_MIME_TYPES });
  return ok(saved, 201);
});
