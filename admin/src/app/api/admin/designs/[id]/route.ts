import { z } from "zod";
import { HttpError, assertObjectId, ok, parseBody, requireAdmin, route } from "@/lib/api";
import { deleteStoredFile } from "@/lib/uploads";
import { Enquiry, Order, UploadedFile } from "@/models";

type Ctx = { params: Promise<{ id: string }> };
const schema = z.object({
  status: z.enum(["new", "reviewed", "approved", "needs_changes"]),
  adminNote: z.string().trim().max(2000).default(""),
});

export const PATCH = route(async (req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const data = await parseBody(req, schema);
  const f = await UploadedFile.findOneAndUpdate({ _id: id, kind: { $in: ["design", "attachment"] } }, data, { new: true });
  if (!f) throw new HttpError(404, "File not found");
  return ok({ ok: true });
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const f = await UploadedFile.findById(id);
  if (!f) throw new HttpError(404, "File not found");
  if (await Order.exists({ "items.design": id })) {
    throw new HttpError(409, "This design belongs to a placed order and can't be deleted.");
  }
  await Enquiry.updateMany({ attachments: id }, { $pull: { attachments: id } });
  await deleteStoredFile(f.storedName);
  await f.deleteOne();
  return ok({ ok: true });
});
