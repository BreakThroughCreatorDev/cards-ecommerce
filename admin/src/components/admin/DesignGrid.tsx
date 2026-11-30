"use client";
/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, Eye, FileText } from "lucide-react";
import { adminApi } from "@/lib/adminClient";
import { formatBytes, formatDateTime } from "@/utils/format";
import { Badge, ConfirmDelete, Modal, useToast } from "./ui";

export interface DesignRow {
  _id: string;
  originalName: string;
  storedName: string;
  mimeType: string;
  size: number;
  productName: string;
  customerName: string;
  customerEmail: string;
  orderNumber: string;
  status: "new" | "reviewed" | "approved" | "needs_changes";
  adminNote: string;
  createdAt: string;
}

const url = (d: DesignRow) => `/api/files/${d.storedName}`;
const downloadUrl = (d: DesignRow) => `${url(d)}?download=1&filename=${encodeURIComponent(d.originalName)}`;

export function DesignGrid({ designs }: { designs: DesignRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const [preview, setPreview] = useState<DesignRow | null>(null);

  async function update(d: DesignRow, patch: Partial<Pick<DesignRow, "status" | "adminNote">>) {
    try {
      await adminApi(`/api/admin/designs/${d._id}`, "PATCH", { status: patch.status ?? d.status, adminNote: patch.adminNote ?? d.adminNote });
      toast("success", "Design updated");
      router.refresh();
    } catch (e) { toast("error", (e as Error).message); }
  }

  if (!designs.length) return <div className="admin-card text-sm text-gray-500">No uploaded designs yet.</div>;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {designs.map((d) => (
          <div key={d._id} className="admin-card flex flex-col !p-0">
            <button onClick={() => setPreview(d)} className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-t-xl bg-gray-100">
              {d.mimeType.startsWith("image/") ? (
                <img src={url(d)} alt={d.originalName} className="h-full w-full object-contain" loading="lazy" />
              ) : (
                <span className="flex flex-col items-center text-gray-500"><FileText className="h-12 w-12 text-red-500" /><span className="mt-1 text-xs font-semibold">PDF</span></span>
              )}
            </button>
            <div className="flex flex-1 flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="truncate text-sm font-semibold" title={d.originalName}>{d.originalName}</p>
                <Badge value={d.status} />
              </div>
              <dl className="mt-2 space-y-0.5 text-xs text-gray-500">
                <div><dt className="inline">Product: </dt><dd className="inline text-gray-700">{d.productName || "—"}</dd></div>
                <div><dt className="inline">Customer: </dt><dd className="inline text-gray-700">{d.customerName ? `${d.customerName} (${d.customerEmail})` : "Not checked out yet"}</dd></div>
                {d.orderNumber && <div><dt className="inline">Order: </dt><dd className="inline font-mono text-gray-700">{d.orderNumber}</dd></div>}
                <div>{formatDateTime(d.createdAt)} · {formatBytes(d.size)}</div>
              </dl>
              <select className="admin-input mt-3 !py-1.5" value={d.status} onChange={(e) => update(d, { status: e.target.value as DesignRow["status"] })}>
                <option value="new">New</option><option value="reviewed">Reviewed</option><option value="approved">Approved</option><option value="needs_changes">Needs changes</option>
              </select>
              <div className="mt-3 flex items-center justify-between border-t pt-3">
                <div className="flex gap-3">
                  <button onClick={() => setPreview(d)} className="flex items-center gap-1 text-sm font-medium text-navy-700 hover:underline"><Eye className="h-4 w-4" /> Preview</button>
                  <a href={downloadUrl(d)} className="flex items-center gap-1 text-sm font-medium text-navy-700 hover:underline"><Download className="h-4 w-4" /> Download</a>
                </div>
                <ConfirmDelete label="" onConfirm={async () => { try { await adminApi(`/api/admin/designs/${d._id}`, "DELETE"); toast("success", "Deleted"); router.refresh(); } catch (e) { toast("error", (e as Error).message); } }} />
              </div>
            </div>
          </div>
        ))}
      </div>
      <Modal open={!!preview} onClose={() => setPreview(null)} title={preview?.originalName ?? ""} wide>
        {preview && (
          <div>
            {preview.mimeType.startsWith("image/") ? (
              <img src={url(preview)} alt={preview.originalName} className="mx-auto max-h-[65vh] object-contain" />
            ) : (
              <iframe src={url(preview)} title={preview.originalName} className="h-[65vh] w-full rounded border" />
            )}
            <NoteEditor design={preview} onSave={(note) => update(preview, { adminNote: note })} />
            <div className="mt-4 flex justify-end gap-2">
              <a href={url(preview)} target="_blank" rel="noopener" className="btn-outline !py-2">Open in new tab</a>
              <a href={downloadUrl(preview)} className="btn-navy !py-2"><Download className="h-4 w-4" /> Download</a>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

function NoteEditor({ design, onSave }: { design: DesignRow; onSave: (note: string) => void }) {
  const [note, setNote] = useState(design.adminNote);
  return (
    <div className="mt-4">
      <label className="admin-label">Internal note</label>
      <div className="flex gap-2">
        <input className="admin-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Low resolution, asked customer for vector logo" />
        <button type="button" onClick={() => onSave(note)} className="btn-outline !py-2">Save</button>
      </div>
    </div>
  );
}
