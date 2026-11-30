/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import mongoose from "mongoose";
import { ArrowLeft, Download, FileText, Mail, Phone } from "lucide-react";
import { Badge } from "@/components/admin/ui";
import { EnquiryStatusForm } from "@/components/admin/EnquiryStatusForm";
import { connectDB, serialize } from "@/lib/db";
import { Enquiry } from "@/models";
import { formatBytes, formatDateTime } from "@/utils/format";

export const metadata = { title: "Enquiry" };

interface Attachment { _id: string; originalName: string; storedName: string; mimeType: string; size: number }

export default async function EnquiryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) notFound();
  await connectDB();
  const doc = await Enquiry.findById(id).populate("attachments").lean();
  if (!doc) notFound();
  const e = serialize<Record<string, string> & { attachments: Attachment[]; quotedAmount: number | null; status: "new" | "in_progress" | "quoted" | "closed" }>(doc);
  const fields: [string, string][] = [
    ["Company", e.company], ["Product / service", e.productInterest], ["Quantity", e.quantity], ["Budget", e.budget], ["Needed by", e.deadline], ["Subject", e.subject],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <div className="max-w-5xl">
      <Link href="/admin/enquiries" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-navy-700"><ArrowLeft className="h-4 w-4" /> Enquiries</Link>
      <div className="mt-2 mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{e.name}</h1>
        <Badge value={e.type} label={e.type === "bulk" ? "Bulk quote" : e.type === "design_service" ? "Design service" : "Contact"} />
        <Badge value={e.status} />
        <span className="text-sm text-gray-500">Received {formatDateTime(e.createdAt)}</span>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <section className="admin-card">
            <h2 className="mb-3 font-semibold">Requirements</h2>
            {fields.length > 0 && (
              <dl className="mb-4 grid gap-3 sm:grid-cols-2">
                {fields.map(([k, v]) => <div key={k}><dt className="text-xs text-gray-500">{k}</dt><dd className="text-sm font-medium">{v}</dd></div>)}
              </dl>
            )}
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-gray-800">{e.message}</p>
          </section>
          <section className="admin-card">
            <h2 className="mb-3 font-semibold">Attachments ({e.attachments.length})</h2>
            {e.attachments.length === 0 && <p className="text-sm text-gray-500">No attachments.</p>}
            <ul className="grid gap-3 sm:grid-cols-2">
              {e.attachments.map((a) => (
                <li key={a._id} className="flex items-center gap-3 rounded-lg border p-3">
                  <a href={`/api/files/${a.storedName}`} target="_blank" className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded bg-gray-100">
                    {a.mimeType.startsWith("image/") ? <img src={`/api/files/${a.storedName}`} alt="" className="h-full w-full object-cover" /> : <FileText className="h-6 w-6 text-red-500" />}
                  </a>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{a.originalName}</p>
                    <p className="text-xs text-gray-500">{formatBytes(a.size)}</p>
                    <div className="mt-1 flex gap-3 text-xs">
                      <a href={`/api/files/${a.storedName}`} target="_blank" className="text-navy-700 hover:underline">Preview</a>
                      <a href={`/api/files/${a.storedName}?download=1&filename=${encodeURIComponent(a.originalName)}`} className="inline-flex items-center gap-0.5 text-navy-700 hover:underline"><Download className="h-3 w-3" />Download</a>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div className="space-y-6">
          <section className="admin-card">
            <h2 className="mb-3 font-semibold">Contact</h2>
            <p className="flex items-center gap-2 text-sm"><Mail className="h-4 w-4 text-gray-400" /><a href={`mailto:${e.email}`} className="text-navy-700 hover:underline">{e.email}</a></p>
            {e.phone && <p className="mt-2 flex items-center gap-2 text-sm"><Phone className="h-4 w-4 text-gray-400" /><a href={`tel:${e.phone}`} className="text-navy-700 hover:underline">{e.phone}</a></p>}
          </section>
          <EnquiryStatusForm id={e._id} status={e.status} adminNotes={e.adminNotes ?? ""} quotedAmount={e.quotedAmount} />
        </div>
      </div>
    </div>
  );
}
