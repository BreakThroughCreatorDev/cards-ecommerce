"use client";
// Small fetch wrapper for admin client components: JSON in/out, throws readable errors.

export async function adminApi<T = unknown>(url: string, method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401) {
    window.location.href = `/admin/login?next=${encodeURIComponent(window.location.pathname)}`;
    throw new Error("Session expired");
  }
  if (!res.ok) {
    const fieldErrors = json?.details?.fieldErrors as Record<string, string[]> | undefined;
    const first = fieldErrors && Object.entries(fieldErrors).find(([, v]) => v?.length);
    throw new Error(first ? `${first[0]}: ${first[1][0]}` : json.error || `Request failed (${res.status})`);
  }
  return json as T;
}

export async function adminUpload(file: File, kind: "product_image" | "content" = "product_image") {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("kind", kind);
  const res = await fetch("/api/admin/uploads", { method: "POST", body: fd });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Upload failed");
  return json as { url: string; fileId: string };
}
