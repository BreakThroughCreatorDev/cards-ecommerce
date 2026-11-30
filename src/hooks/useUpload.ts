"use client";
import { useState } from "react";
import type { UploadedFileRef } from "@/types";

/** Uploads a single file via multipart/form-data and tracks progress state. */
export function useUpload(endpoint: string) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File, extra: Record<string, string> = {}): Promise<UploadedFileRef | null> {
    setError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      Object.entries(extra).forEach(([k, v]) => fd.append(k, v));
      const res = await fetch(endpoint, { method: "POST", body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Upload failed");
      return json as UploadedFileRef;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
      return null;
    } finally {
      setUploading(false);
    }
  }

  return { upload, uploading, error, setError };
}
