import { and, eq, inArray } from "drizzle-orm";
import { ok, parseBody, route } from "@/lib/api";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";
import { enquirySchema } from "@/lib/validation";
import { enquiries, uploadedFiles } from "@/db/schema";

export const POST = route(async (req: Request) => {
  rateLimit(req, "enquiry", 5, 10 * 60_000);
  const { website, attachments, ...data } = await parseBody(req, enquirySchema);
  if (website) return ok({ ok: true }, 201); // honeypot tripped: pretend success
  // Only accept attachments that were uploaded as enquiry attachments.
  const valid = attachments.length
    ? (
        await db
          .select({ id: uploadedFiles.id })
          .from(uploadedFiles)
          .where(and(inArray(uploadedFiles.id, attachments), eq(uploadedFiles.kind, "attachment")))
      ).map((f) => f.id)
    : [];
  const [enquiry] = await db
    .insert(enquiries)
    .values({ ...data, attachments: valid })
    .returning({ id: enquiries.id });
  if (valid.length) {
    await db
      .update(uploadedFiles)
      .set({ customerName: data.name, customerEmail: data.email })
      .where(inArray(uploadedFiles.id, valid));
  }
  return ok({ ok: true, id: enquiry.id }, 201);
});
