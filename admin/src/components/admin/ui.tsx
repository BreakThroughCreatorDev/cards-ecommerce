"use client";
/* eslint-disable @next/next/no-img-element */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { CheckCircle2, ImagePlus, Loader2, Trash2, X, XCircle } from "lucide-react";
import { adminUpload } from "@/lib/adminClient";

// ------------------------------------------------------------------ Toasts
type Toast = { id: number; type: "success" | "error"; message: string };
const ToastCtx = createContext<(type: Toast["type"], message: string) => void>(() => undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((type: Toast["type"], message: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, type, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed right-4 bottom-4 z-[100] space-y-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${t.type === "success" ? "bg-emerald-600" : "bg-red-600"}`}>
            {t.type === "success" ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

// ------------------------------------------------------------------ Layout bits
export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:p-10" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`w-full ${wide ? "max-w-3xl" : "max-w-lg"} rounded-xl bg-white shadow-2xl`}>
        <div className="flex items-center justify-between border-b px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Close"><X className="h-5 w-5 text-gray-500" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 rounded-full transition ${checked ? "bg-emerald-500" : "bg-gray-300"} disabled:opacity-50`}
      >
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? "left-[18px]" : "left-0.5"}`} />
      </button>
      {label}
    </label>
  );
}

const BADGE: Record<string, string> = {
  new: "bg-blue-100 text-blue-800",
  in_progress: "bg-amber-100 text-amber-800",
  quoted: "bg-violet-100 text-violet-800",
  closed: "bg-gray-200 text-gray-700",
  reviewed: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  needs_changes: "bg-red-100 text-red-800",
  active: "bg-emerald-100 text-emerald-800",
  inactive: "bg-gray-200 text-gray-600",
  bulk: "bg-orange-100 text-orange-800",
  contact: "bg-sky-100 text-sky-800",
  design_service: "bg-pink-100 text-pink-800",
};
export function Badge({ value, label }: { value: string; label?: string }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${BADGE[value] ?? "bg-gray-100 text-gray-700"}`}>
      {label ?? value.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())}
    </span>
  );
}

export function ConfirmDelete({ onConfirm, label = "Delete", disabled }: { onConfirm: () => Promise<void> | void; label?: string; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy || disabled}
      onClick={async () => {
        if (!window.confirm("Are you sure? This cannot be undone.")) return;
        setBusy(true);
        try { await onConfirm(); } finally { setBusy(false); }
      }}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
      title={label}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
      <span className="sr-only sm:not-sr-only">{label}</span>
    </button>
  );
}

// ------------------------------------------------------------------ Image fields
export function ImageField({ value, onChange, label = "Image", kind = "content" }: { value: string; onChange: (url: string) => void; label?: string; kind?: "content" | "product_image" }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  return (
    <div>
      <p className="admin-label">{label}</p>
      <div className="flex items-center gap-3">
        <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border bg-gray-50">
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-5 w-5 text-gray-400" />}
        </div>
        <div className="flex-1 space-y-1.5">
          <input className="admin-input" placeholder="/api/files/… or https://…" value={value} onChange={(e) => onChange(e.target.value)} />
          <div className="flex gap-2">
            <button type="button" className="text-xs font-semibold text-navy-700 hover:underline" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? "Uploading…" : "Upload image"}
            </button>
            {value && <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => onChange("")}>Remove</button>}
          </div>
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setBusy(true);
          try { onChange((await adminUpload(f, kind)).url); } catch (err) { toast("error", (err as Error).message); } finally { setBusy(false); }
        }}
      />
    </div>
  );
}

export function MultiImageField({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const move = (i: number, d: -1 | 1) => {
    const next = [...value];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {value.map((src, i) => (
          <div key={src + i} className="group relative aspect-square overflow-hidden rounded-lg border bg-gray-50">
            <img src={src} alt="" className="h-full w-full object-cover" />
            {i === 0 ? (
              <span className="absolute top-1 left-1 rounded bg-navy-700 px-1.5 py-0.5 text-[10px] font-bold text-white">MAIN</span>
            ) : (
              <button
                type="button"
                onClick={() => onChange([src, ...value.filter((_, x) => x !== i)])}
                className="absolute top-1 left-1 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-navy-700 shadow hover:bg-white"
              >
                Make main
              </button>
            )}
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/60 p-1 opacity-0 transition group-hover:opacity-100">
              <button type="button" onClick={() => move(i, -1)} className="px-1 text-xs text-white">◀</button>
              <button type="button" onClick={() => onChange(value.filter((_, x) => x !== i))} className="px-1 text-xs text-red-300">Remove</button>
              <button type="button" onClick={() => move(i, 1)} className="px-1 text-xs text-white">▶</button>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className="flex aspect-square flex-col items-center justify-center rounded-lg border-2 border-dashed text-xs text-gray-500 hover:border-navy-600 hover:text-navy-700"
        >
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
          <span className="mt-1">Add images</span>
        </button>
      </div>
      <p className="mt-2 text-xs text-gray-500">PNG, JPG or WEBP. The MAIN image is shown on product cards and first on the product page. Click “Make main” on any image to change it, then save.</p>
      <input
        ref={input}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (!files.length) return;
          setBusy(true);
          const urls: string[] = [];
          for (const f of files) {
            try { urls.push((await adminUpload(f, "product_image")).url); } catch (err) { toast("error", `${f.name}: ${(err as Error).message}`); }
          }
          // Bundled stock photos live under /images/. If the main image is still one of those, the
          // admin's own upload takes over as the main image; otherwise uploads are added at the end.
          const stockIsMain = value[0]?.startsWith("/images/");
          onChange(stockIsMain ? [...urls, ...value] : [...value, ...urls]);
          if (urls.length && stockIsMain) toast("success", "Your photo is now the main image");
          setBusy(false);
        }}
      />
    </div>
  );
}
