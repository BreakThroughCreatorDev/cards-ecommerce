"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { FileText, Loader2, UploadCloud, X } from "lucide-react";
import { useUpload } from "@/hooks/useUpload";
import { formatBytes } from "@/utils/format";
import type { UploadedFileRef } from "@/types";

const ACCEPT = ".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg";
const ALLOWED = ["application/pdf", "image/png", "image/jpeg"];

/** Drag & drop design upload (PDF, PNG, JPG, JPEG) with server-side type validation. */
export function DesignUploader({
  value,
  onChange,
  productId,
  endpoint = "/api/uploads/design",
  label = "Drop your design here or click to browse",
}: {
  value: UploadedFileRef | null;
  onChange: (f: UploadedFileRef | null) => void;
  productId?: string;
  endpoint?: string;
  label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const { upload, uploading, error, setError } = useUpload(endpoint);

  async function handle(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    if (!ALLOWED.includes(file.type) && !/\.(pdf|png|jpe?g)$/i.test(file.name)) {
      setError("Please upload a PDF, PNG, JPG or JPEG file.");
      return;
    }
    const res = await upload(file, productId ? { productId } : {});
    if (res) onChange(res);
  }

  if (value) {
    const isImage = value.mimeType.startsWith("image/");
    return (
      <div className="flex items-center gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-3">
        {isImage ? (
          <img src={value.url} alt="Design preview" className="h-14 w-14 rounded-lg border bg-white object-contain" />
        ) : (
          <span className="flex h-14 w-14 items-center justify-center rounded-lg border bg-white"><FileText className="h-6 w-6 text-red-500" /></span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{value.name}</p>
          <p className="text-xs text-ink-500">{formatBytes(value.size)} · Uploaded ✓ — <a href={value.url} target="_blank" rel="noopener" className="text-brand-600 underline">Preview</a></p>
        </div>
        <button type="button" onClick={() => onChange(null)} className="rounded-md p-1.5 hover:bg-white" aria-label="Remove file">
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files); }}
        className={`flex w-full flex-col items-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${drag ? "border-brand-500 bg-navy-50" : "border-ink-300 hover:border-navy-600"}`}
        disabled={uploading}
      >
        {uploading ? <Loader2 className="h-7 w-7 animate-spin text-navy-700" /> : <UploadCloud className="h-7 w-7 text-navy-700" />}
        <span className="mt-2 text-sm font-semibold">{uploading ? "Uploading…" : label}</span>
        <span className="mt-0.5 text-xs text-ink-500">PDF, PNG, JPG or JPEG · max 20 MB</span>
      </button>
      <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={(e) => { handle(e.target.files); e.target.value = ""; }} />
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
