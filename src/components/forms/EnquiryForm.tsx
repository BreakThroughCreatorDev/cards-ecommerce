"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { enquirySchema } from "@/lib/validation";
import { DesignUploader } from "@/components/product/DesignUploader";
import type { EnquiryType, UploadedFileRef } from "@/types";

type Values = z.input<typeof enquirySchema>;

/** One form powering Bulk Quote, Contact and Design Services enquiries. */
export function EnquiryForm({
  type,
  productOptions = [],
  defaultProduct = "",
  submitLabel = "Send enquiry",
}: {
  type: EnquiryType;
  productOptions?: string[];
  defaultProduct?: string;
  submitLabel?: string;
}) {
  const [files, setFiles] = useState<UploadedFileRef[]>([]);
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(enquirySchema),
    defaultValues: { type, productInterest: defaultProduct },
  });

  async function onSubmit(values: Values) {
    setServerError(null);
    const res = await fetch("/api/enquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...values, type, attachments: files.map((f) => f.fileId) }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return setServerError(json.error || "Could not send your enquiry. Please try again.");
    setDone(true);
    setFiles([]);
    reset({ type });
  }

  if (done) {
    return (
      <div className="card flex flex-col items-center p-10 text-center">
        <CheckCircle2 className="h-14 w-14 text-emerald-500" />
        <p className="mt-4 text-xl font-bold">Thank you! We&apos;ve received your request.</p>
        <p className="mt-1 text-ink-500">Our team will get back to you shortly.</p>
        <button onClick={() => setDone(false)} className="btn-outline mt-6">Send another</button>
      </div>
    );
  }

  const e = errors;
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-6" noValidate>
      {/* Honeypot field: hidden from humans, catches basic bots */}
      <input type="text" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden {...register("website")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="eq-name">Name *</label><input id="eq-name" className="input" autoComplete="name" {...register("name")} />{e.name && <p className="field-error">{e.name.message}</p>}</div>
        <div><label className="label" htmlFor="eq-email">Email *</label><input id="eq-email" type="email" className="input" autoComplete="email" {...register("email")} />{e.email && <p className="field-error">{e.email.message}</p>}</div>
        <div><label className="label" htmlFor="eq-phone">Phone</label><input id="eq-phone" type="tel" className="input" autoComplete="tel" {...register("phone")} /></div>
        <div><label className="label" htmlFor="eq-company">Company</label><input id="eq-company" className="input" autoComplete="organization" {...register("company")} /></div>
      </div>

      {type === "contact" && (
        <div><label className="label" htmlFor="eq-subject">Subject</label><input id="eq-subject" className="input" {...register("subject")} /></div>
      )}

      {type !== "contact" && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label className="label" htmlFor="eq-product">{type === "design_service" ? "What do you need designed?" : "Product"}</label>
            <input id="eq-product" list="eq-products" className="input" {...register("productInterest")} placeholder="e.g. Business Cards" />
            <datalist id="eq-products">{productOptions.map((p) => <option key={p} value={p} />)}</datalist>
          </div>
          {type === "bulk" ? (
            <div><label className="label" htmlFor="eq-qty">Quantity</label><input id="eq-qty" className="input" {...register("quantity")} placeholder="e.g. 5,000" /></div>
          ) : (
            <div><label className="label" htmlFor="eq-budget">Budget</label><input id="eq-budget" className="input" {...register("budget")} placeholder="Optional" /></div>
          )}
          <div><label className="label" htmlFor="eq-deadline">Needed by</label><input id="eq-deadline" type="date" className="input" {...register("deadline")} /></div>
        </div>
      )}

      <div>
        <label className="label" htmlFor="eq-message">{type === "contact" ? "Message *" : "Requirements *"}</label>
        <textarea id="eq-message" rows={5} className="input" {...register("message")} placeholder={type === "contact" ? "How can we help?" : "Sizes, materials, finishes, colours, delivery location…"} />
        {e.message && <p className="field-error">{e.message.message}</p>}
      </div>

      {type !== "contact" && (
        <div>
          <p className="label">Attachments <span className="font-normal text-ink-500">(optional, up to 5)</span></p>
          <ul className="mb-2 space-y-2">
            {files.map((f) => (
              <li key={f.fileId}>
                <DesignUploader value={f} onChange={() => setFiles((x) => x.filter((y) => y.fileId !== f.fileId))} />
              </li>
            ))}
          </ul>
          {files.length < 5 && (
            <DesignUploader
              value={null}
              endpoint="/api/uploads/attachment"
              label="Attach artwork, references or specs"
              onChange={(f) => f && setFiles((x) => [...x, f])}
            />
          )}
        </div>
      )}

      {serverError && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{serverError}</p>}
      <button type="submit" disabled={isSubmitting} className="btn-primary w-full !py-3 sm:w-auto">
        {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {submitLabel}
      </button>
    </form>
  );
}
