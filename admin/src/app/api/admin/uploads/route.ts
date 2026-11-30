import { ok, requireAdmin, route } from "@/lib/api";
import { IMAGE_MIME_TYPES, saveFile } from "@/lib/uploads";

// Admin image uploads (product images, banners, category images, logos).
export const POST = route(async (req: Request) => {
  await requireAdmin();
  const form = await req.formData();
  const kind = form.get("kind") === "content" ? "content" : "product_image";
  return ok(await saveFile(form.get("file") as File, { kind, allowed: IMAGE_MIME_TYPES }), 201);
});
