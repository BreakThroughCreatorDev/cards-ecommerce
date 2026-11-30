import { HttpError, assertObjectId, ok, parseBody, requireAdmin, route } from "@/lib/api";
import { enquiryUpdateSchema } from "@/lib/validation";
import { Enquiry } from "@/models";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route(async (req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const data = await parseBody(req, enquiryUpdateSchema);
  const e = await Enquiry.findByIdAndUpdate(id, data, { new: true });
  if (!e) throw new HttpError(404, "Enquiry not found");
  return ok({ ok: true });
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  await Enquiry.deleteOne({ _id: id });
  return ok({ ok: true });
});
