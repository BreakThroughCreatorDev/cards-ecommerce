import { ok, parseBody, route } from "@/lib/api";
import { rateLimit } from "@/lib/rateLimit";
import { enquirySchema } from "@/lib/validation";
import { Enquiry, UploadedFile } from "@/models";

export const POST = route(async (req: Request) => {
  rateLimit(req, "enquiry", 5, 10 * 60_000);
  const { website, attachments, ...data } = await parseBody(req, enquirySchema);
  if (website) return ok({ ok: true }, 201); // honeypot tripped: pretend success
  // Only accept attachments that were uploaded as enquiry attachments.
  const valid = attachments.length
    ? await UploadedFile.find({ _id: { $in: attachments }, kind: "attachment" }).select("_id").lean()
    : [];
  const enquiry = await Enquiry.create({ ...data, attachments: valid.map((f) => f._id) });
  if (valid.length) {
    await UploadedFile.updateMany(
      { _id: { $in: valid.map((f) => f._id) } },
      { $set: { customerName: data.name, customerEmail: data.email } }
    );
  }
  return ok({ ok: true, id: String(enquiry._id) }, 201);
});
