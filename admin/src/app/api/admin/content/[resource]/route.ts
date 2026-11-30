import { HttpError, ok, parseBody, requireAdmin, route } from "@/lib/api";
import { CONTENT } from "../registry";

type Ctx = { params: Promise<{ resource: string }> };

function resolve(resource: string) {
  const r = CONTENT[resource];
  if (!r) throw new HttpError(404, "Unknown content type");
  return r;
}

export const GET = route(async (_req: Request, { params }: Ctx) => {
  await requireAdmin();
  const r = resolve((await params).resource);
  return ok(await r.model.find().sort(r.sort).lean());
});

export const POST = route(async (req: Request, { params }: Ctx) => {
  await requireAdmin();
  const r = resolve((await params).resource);
  const data = await parseBody(req, r.schema);
  return ok(await r.model.create(data), 201);
});
