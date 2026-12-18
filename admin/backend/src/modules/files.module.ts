import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Query, Res, UploadedFile as UploadedPart, UseGuards, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { z } from "zod";
import { enquiryUpdateSchema } from "@/lib/validation";
import { deleteStoredFile, IMAGE_MIME_TYPES, MAX_UPLOAD_BYTES, readStoredFile, saveFile } from "@/lib/uploads";
import { and, count, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { db, likeContains, toDTO, toDTOs } from "@/lib/db";
import { enquiries, orders, uploadedFiles } from "@/db/schema";
import { AdminGuard, assertId, HttpError, parse } from "../common/http";

// ------------------------------------------------------------------ designs (customer artwork)
const designUpdateSchema = z.object({
  status: z.enum(["new", "reviewed", "approved", "needs_changes"]),
  adminNote: z.string().trim().max(2000).default(""),
});
const DESIGN_PAGE = 48;

@Controller("admin/designs")
@UseGuards(AdminGuard)
export class DesignsController {
  /** ?kind=attachment for enquiry attachments (default: product designs), ?status, ?q, ?page */
  @Get()
  async list(@Query("kind") kind?: string, @Query("status") status?: string, @Query("q") q?: string, @Query("page") pageParam?: string) {
    const f = uploadedFiles;
    const where: (SQL | undefined)[] = [eq(f.kind, kind === "attachment" ? "attachment" : "design")];
    if (status) where.push(eq(f.status, status as "new"));
    if (q) {
      const p = likeContains(q.slice(0, 80));
      where.push(or(ilike(f.originalName, p), ilike(f.productName, p), ilike(f.customerName, p), ilike(f.customerEmail, p), ilike(f.orderNumber, p)));
    }
    const filter = and(...where);
    const page = Math.max(1, Number(pageParam) || 1);
    const [items, [{ total }]] = await Promise.all([
      db.select().from(f).where(filter).orderBy(desc(f.createdAt), desc(f.id)).offset((page - 1) * DESIGN_PAGE).limit(DESIGN_PAGE),
      db.select({ total: count() }).from(f).where(filter),
    ]);
    return { items: toDTOs(items), total, page, pageSize: DESIGN_PAGE };
  }

  @Patch(":id")
  async update(@Param("id") id: string, @Body() body: unknown) {
    assertId(id);
    const data = parse(designUpdateSchema, body);
    const [f] = await db
      .update(uploadedFiles)
      .set(data)
      .where(and(eq(uploadedFiles.id, id), inArray(uploadedFiles.kind, ["design", "attachment"])))
      .returning({ id: uploadedFiles.id });
    if (!f) throw new HttpError(404, "File not found");
    return { ok: true };
  }

  @Delete(":id")
  async remove(@Param("id") id: string) {
    assertId(id);
    const [f] = await db.select({ storedName: uploadedFiles.storedName }).from(uploadedFiles).where(eq(uploadedFiles.id, id)).limit(1);
    if (!f) throw new HttpError(404, "File not found");
    const [inOrder] = await db
      .select({ id: orders.id })
      .from(orders)
      .where(sql`${orders.items} @> ${JSON.stringify([{ design: id }])}::jsonb`)
      .limit(1);
    if (inOrder) throw new HttpError(409, "This design belongs to a placed order and can't be deleted.");
    await db
      .update(enquiries)
      .set({ attachments: sql`array_remove(${enquiries.attachments}, ${id}::uuid)` })
      .where(sql`${id}::uuid = any(${enquiries.attachments})`);
    await deleteStoredFile(f.storedName);
    await db.delete(uploadedFiles).where(eq(uploadedFiles.id, id));
    return { ok: true };
  }
}

// ------------------------------------------------------------------ enquiries
const ENQUIRY_PAGE = 50;

@Controller("admin/enquiries")
@UseGuards(AdminGuard)
export class EnquiriesController {
  /** ?status, ?type, ?q, ?page. Also returns how many enquiries are in each status. */
  @Get()
  async list(@Query("status") status?: string, @Query("type") type?: string, @Query("q") q?: string, @Query("page") pageParam?: string) {
    const e = enquiries;
    const where: (SQL | undefined)[] = [];
    if (status) where.push(eq(e.status, status as "new"));
    if (type) where.push(eq(e.type, type as "bulk"));
    if (q) {
      const p = likeContains(q.slice(0, 80));
      where.push(or(ilike(e.name, p), ilike(e.email, p), ilike(e.company, p), ilike(e.productInterest, p), ilike(e.message, p)));
    }
    const filter = and(...where);
    const page = Math.max(1, Number(pageParam) || 1);
    const [items, [{ total }], counts] = await Promise.all([
      db.select().from(e).where(filter).orderBy(desc(e.createdAt), desc(e.id)).offset((page - 1) * ENQUIRY_PAGE).limit(ENQUIRY_PAGE),
      db.select({ total: count() }).from(e).where(filter),
      db.select({ status: e.status, n: count() }).from(e).groupBy(e.status),
    ]);
    const byStatus = Object.fromEntries(counts.map((c) => [c.status, c.n]));
    return { items: toDTOs(items), total, page, pageSize: ENQUIRY_PAGE, counts: byStatus };
  }

  /** One enquiry with its attachments. */
  @Get(":id")
  async get(@Param("id") id: string) {
    assertId(id);
    const [doc] = await db.select().from(enquiries).where(eq(enquiries.id, id)).limit(1);
    if (!doc) throw new HttpError(404, "Enquiry not found");
    const files = doc.attachments.length
      ? await db.select().from(uploadedFiles).where(inArray(uploadedFiles.id, doc.attachments))
      : [];
    const byId = new Map(files.map((f) => [f.id, f]));
    // In the enquiry's own order; attachments deleted since are left out.
    const attachments = doc.attachments.flatMap((a) => (byId.has(a) ? [toDTO(byId.get(a))] : []));
    return { ...toDTO<Record<string, unknown>>(doc), attachments };
  }

  @Patch(":id")
  async update(@Param("id") id: string, @Body() body: unknown) {
    assertId(id);
    const data = parse(enquiryUpdateSchema, body);
    const [e] = await db.update(enquiries).set(data).where(eq(enquiries.id, id)).returning({ id: enquiries.id });
    if (!e) throw new HttpError(404, "Enquiry not found");
    return { ok: true };
  }

  @Delete(":id")
  async remove(@Param("id") id: string) {
    assertId(id);
    await db.delete(enquiries).where(eq(enquiries.id, id));
    return { ok: true };
  }
}

// ------------------------------------------------------------------ uploads & file serving
@Controller("admin/uploads")
@UseGuards(AdminGuard)
export class UploadsController {
  /** Admin image uploads (product images, banners, category images, logos). Field "file", optional "kind". */
  @Post()
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_UPLOAD_BYTES } }))
  async upload(@UploadedPart() part: Express.Multer.File | undefined, @Body("kind") kind?: string) {
    if (!part) throw new HttpError(400, "No file provided");
    const file = new File([new Uint8Array(part.buffer)], part.originalname, { type: part.mimetype });
    return saveFile(file, { kind: kind === "content" ? "content" : "product_image", allowed: IMAGE_MIME_TYPES });
  }
}

const TYPES: Record<string, string> = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

@Controller("files")
export class FilesController {
  /** Serves uploaded files by their random stored name. ?download=1 forces a download. */
  @Get(":name")
  async get(@Param("name") name: string, @Query("download") download: string | undefined, @Query("filename") filename: string | undefined, @Res() res: Response) {
    const buf = await readStoredFile(name);
    if (!buf) throw new HttpError(404, "Not found");
    res.setHeader("Content-Type", TYPES[name.split(".").pop()!]);
    res.setHeader("Content-Length", String(buf.length));
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (download === "1") {
      const safe = (filename || name).replace(/[^\w.\- ()]/g, "_");
      res.setHeader("Content-Disposition", `attachment; filename="${safe}"`);
    }
    res.end(buf);
  }
}

@Module({ controllers: [DesignsController, EnquiriesController, UploadsController, FilesController] })
export class FilesModule {}
