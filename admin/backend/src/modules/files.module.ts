import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Query, Res, UploadedFile as UploadedPart, UseGuards, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { z } from "zod";
import { enquiryUpdateSchema } from "@/lib/validation";
import { deleteStoredFile, IMAGE_MIME_TYPES, MAX_UPLOAD_BYTES, readStoredFile, saveFile } from "@/lib/uploads";
import { Enquiry, Order, UploadedFile } from "@/models";
import { escapeRegex } from "@/utils/format";
import { AdminGuard, assertObjectId, HttpError, parse, plain } from "../common/http";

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
    const filter: Record<string, unknown> = { kind: kind === "attachment" ? "attachment" : "design" };
    if (status) filter.status = status;
    if (q) {
      const rx = new RegExp(escapeRegex(q.slice(0, 80)), "i");
      filter.$or = [{ originalName: rx }, { productName: rx }, { customerName: rx }, { customerEmail: rx }, { orderNumber: rx }];
    }
    const page = Math.max(1, Number(pageParam) || 1);
    const [items, total] = await Promise.all([
      UploadedFile.find(filter).sort({ createdAt: -1 }).skip((page - 1) * DESIGN_PAGE).limit(DESIGN_PAGE).lean(),
      UploadedFile.countDocuments(filter),
    ]);
    return { items: plain(items), total, page, pageSize: DESIGN_PAGE };
  }

  @Patch(":id")
  async update(@Param("id") id: string, @Body() body: unknown) {
    assertObjectId(id);
    const data = parse(designUpdateSchema, body);
    const f = await UploadedFile.findOneAndUpdate({ _id: id, kind: { $in: ["design", "attachment"] } }, data, { new: true });
    if (!f) throw new HttpError(404, "File not found");
    return { ok: true };
  }

  @Delete(":id")
  async remove(@Param("id") id: string) {
    assertObjectId(id);
    const f = await UploadedFile.findById(id);
    if (!f) throw new HttpError(404, "File not found");
    if (await Order.exists({ "items.design": id })) {
      throw new HttpError(409, "This design belongs to a placed order and can't be deleted.");
    }
    await Enquiry.updateMany({ attachments: id }, { $pull: { attachments: id } });
    await deleteStoredFile(f.storedName);
    await f.deleteOne();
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
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (type) filter.type = type;
    if (q) {
      const rx = new RegExp(escapeRegex(q.slice(0, 80)), "i");
      filter.$or = [{ name: rx }, { email: rx }, { company: rx }, { productInterest: rx }, { message: rx }];
    }
    const page = Math.max(1, Number(pageParam) || 1);
    const [items, total, counts] = await Promise.all([
      Enquiry.find(filter).sort({ createdAt: -1 }).skip((page - 1) * ENQUIRY_PAGE).limit(ENQUIRY_PAGE).lean(),
      Enquiry.countDocuments(filter),
      Enquiry.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
    ]);
    const byStatus = Object.fromEntries(counts.map((c: { _id: string; n: number }) => [c._id, c.n]));
    return { items: plain(items), total, page, pageSize: ENQUIRY_PAGE, counts: byStatus };
  }

  /** One enquiry with its attachments. */
  @Get(":id")
  async get(@Param("id") id: string) {
    assertObjectId(id);
    const doc = await Enquiry.findById(id).populate("attachments").lean();
    if (!doc) throw new HttpError(404, "Enquiry not found");
    return doc;
  }

  @Patch(":id")
  async update(@Param("id") id: string, @Body() body: unknown) {
    assertObjectId(id);
    const data = parse(enquiryUpdateSchema, body);
    const e = await Enquiry.findByIdAndUpdate(id, data, { new: true });
    if (!e) throw new HttpError(404, "Enquiry not found");
    return { ok: true };
  }

  @Delete(":id")
  async remove(@Param("id") id: string) {
    assertObjectId(id);
    await Enquiry.deleteOne({ _id: id });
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
