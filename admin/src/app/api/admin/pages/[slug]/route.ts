import { HttpError, ok, parseBody, requireAdmin, route } from "@/lib/api";
import { pageSchema } from "@/lib/validation";
import { Page } from "@/models";

const EDITABLE = ["about", "design-services", "privacy-policy", "terms-and-conditions"];

export const PUT = route(async (req: Request, { params }: { params: Promise<{ slug: string }> }) => {
  await requireAdmin();
  const { slug } = await params;
  if (!EDITABLE.includes(slug)) throw new HttpError(404, "Unknown page");
  const data = await parseBody(req, pageSchema);
  const page = await Page.findOneAndUpdate({ slug }, { ...data, slug }, { new: true, upsert: true });
  return ok(page);
});
