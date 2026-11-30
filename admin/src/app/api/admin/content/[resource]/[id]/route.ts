import { HttpError, assertObjectId, ok, parseBody, requireAdmin, route } from "@/lib/api";
import { CONTENT } from "../../registry";

type Ctx = { params: Promise<{ resource: string; id: string }> };

export const PUT = route(async (req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { resource, id } = await params;
  const r = CONTENT[resource];
  if (!r) throw new HttpError(404, "Unknown content type");
  assertObjectId(id);
  const data = await parseBody(req, r.schema);
  const doc = await r.model.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  if (!doc) throw new HttpError(404, "Not found");
  return ok(doc);
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { resource, id } = await params;
  const r = CONTENT[resource];
  if (!r) throw new HttpError(404, "Unknown content type");
  assertObjectId(id);
  await r.model.deleteOne({ _id: id });
  return ok({ ok: true });
});
