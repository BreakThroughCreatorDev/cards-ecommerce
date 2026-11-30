"use client";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Trash2 } from "lucide-react";
import { settingsSchema } from "@/lib/validation";
import { adminApi } from "@/lib/adminClient";
import { ImageField, Toggle, useToast } from "./ui";

type Values = z.input<typeof settingsSchema>;
export type SettingsSection = "website" | "homepage" | "contact" | "shipping" | "payment";

function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return <div className={full ? "sm:col-span-2" : ""}><label className="admin-label">{label}</label>{children}</div>;
}

/** Edits the singleton site settings. `sections` controls which groups are shown; the rest are preserved. */
export function SettingsForm({ initial, sections }: { initial: Values; sections: SettingsSection[] }) {
  const router = useRouter();
  const toast = useToast();
  const { register, control, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(settingsSchema), defaultValues: initial });
  const topLinks = useFieldArray({ control, name: "topLinks" });
  const social = useFieldArray({ control, name: "social" });
  const steps = useFieldArray({ control, name: "howItWorks" });
  const has = (s: SettingsSection) => sections.includes(s);

  async function onSubmit(v: Values) {
    try { await adminApi("/api/admin/settings", "PUT", v); toast("success", "Settings saved"); router.refresh(); }
    catch (e) { toast("error", (e as Error).message); }
  }
  const errText = (e: unknown) => (e as { message?: string } | undefined)?.message;

  return (
    <form onSubmit={handleSubmit(onSubmit, () => toast("error", "Please fix the highlighted fields"))} className="space-y-6">
      {has("website") && (
        <section className="admin-card">
          <h2 className="mb-4 font-semibold">Website</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Site name"><input className="admin-input" {...register("siteName")} />{errText(errors.siteName) && <p className="field-error">{errText(errors.siteName)}</p>}</Field>
            <Field label="Currency code"><input className="admin-input" {...register("currency")} /></Field>
            <Field label="Tagline" full><input className="admin-input" {...register("tagline")} /></Field>
            <Field label="Announcement bar" full><input className="admin-input" {...register("announcement")} /></Field>
            <div className="sm:col-span-2"><Controller control={control} name="logoUrl" render={({ field }) => <ImageField value={field.value ?? ""} onChange={field.onChange} label="Logo (optional — text logo used if empty)" />} /></div>
            <Field label="SEO title"><input className="admin-input" {...register("seo.title")} /></Field>
            <Field label="SEO description"><input className="admin-input" {...register("seo.description")} /></Field>
          </div>
          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between"><p className="admin-label !mb-0">Top bar links</p><button type="button" className="text-xs font-semibold text-navy-700" onClick={() => topLinks.append({ label: "", href: "/" })}>+ Add link</button></div>
            {topLinks.fields.map((f, i) => (
              <div key={f.id} className="mb-2 flex gap-2">
                <input className="admin-input" placeholder="Label" {...register(`topLinks.${i}.label`)} />
                <input className="admin-input" placeholder="/faq" {...register(`topLinks.${i}.href`)} />
                <button type="button" onClick={() => topLinks.remove(i)} className="p-2 text-red-600"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between"><p className="admin-label !mb-0">Social links</p><button type="button" className="text-xs font-semibold text-navy-700" onClick={() => social.append({ label: "", url: "https://" })}>+ Add</button></div>
            {social.fields.map((f, i) => (
              <div key={f.id} className="mb-2 flex gap-2">
                <input className="admin-input" placeholder="Instagram" {...register(`social.${i}.label`)} />
                <input className="admin-input" placeholder="https://…" {...register(`social.${i}.url`)} />
                <button type="button" onClick={() => social.remove(i)} className="p-2 text-red-600"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        </section>
      )}

      {has("homepage") && (
        <section className="admin-card">
          <h2 className="mb-4 font-semibold">Homepage sections</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Controller control={control} name="quickOrderEnabled" render={({ field }) => <Toggle checked={!!field.value} onChange={field.onChange} label="Show Quick Order panel" />} />
            <Controller control={control} name="promoCard.enabled" render={({ field }) => <Toggle checked={!!field.value} onChange={field.onChange} label="Show promo card (e.g. Bulk Orders?)" />} />
            <Field label="Promo card title"><input className="admin-input" {...register("promoCard.title")} /></Field>
            <Field label="Promo card link"><input className="admin-input" {...register("promoCard.href")} /></Field>
            <Field label="Promo card text" full><input className="admin-input" {...register("promoCard.subtitle")} /></Field>
          </div>
          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between"><p className="admin-label !mb-0">How It Works steps</p>{steps.fields.length < 6 && <button type="button" className="text-xs font-semibold text-navy-700" onClick={() => steps.append({ title: "", description: "", icon: "✨" })}>+ Add step</button>}</div>
            {steps.fields.map((f, i) => (
              <div key={f.id} className="mb-2 grid gap-2 sm:grid-cols-[70px_1fr_2fr_auto]">
                <input className="admin-input" placeholder="Icon" {...register(`howItWorks.${i}.icon`)} />
                <input className="admin-input" placeholder="Title" {...register(`howItWorks.${i}.title`)} />
                <input className="admin-input" placeholder="Description" {...register(`howItWorks.${i}.description`)} />
                <button type="button" onClick={() => steps.remove(i)} className="p-2 text-red-600"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        </section>
      )}

      {has("contact") && (
        <section className="admin-card">
          <h2 className="mb-4 font-semibold">Contact details & company information</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email"><input className="admin-input" {...register("contact.email")} />{errText(errors.contact?.email) && <p className="field-error">{errText(errors.contact?.email)}</p>}</Field>
            <Field label="Phone"><input className="admin-input" {...register("contact.phone")} /></Field>
            <Field label="WhatsApp"><input className="admin-input" {...register("contact.whatsapp")} /></Field>
            <Field label="Working hours"><input className="admin-input" {...register("contact.hours")} /></Field>
            <Field label="Address" full><input className="admin-input" {...register("contact.address")} /></Field>
            <Field label="Google Maps link" full><input className="admin-input" {...register("contact.mapUrl")} /></Field>
            <Field label="Legal company name"><input className="admin-input" {...register("company.legalName")} /></Field>
            <Field label="Tax registration number (TRN)"><input className="admin-input" {...register("company.trn")} /></Field>
            <Field label="Founded (year)"><input className="admin-input" {...register("company.founded")} /></Field>
            <Field label="Short company description (footer)" full><textarea rows={3} className="admin-input" {...register("company.about")} /></Field>
          </div>
        </section>
      )}

      {has("shipping") && (
        <section id="shipping" className="admin-card">
          <h2 className="mb-4 font-semibold">Shipping & tax</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Standard delivery charge"><input type="number" step="0.01" className="admin-input" {...register("shipping.standardCharge", { valueAsNumber: true })} /></Field>
            <Field label="Express delivery charge"><input type="number" step="0.01" className="admin-input" {...register("shipping.expressCharge", { valueAsNumber: true })} /></Field>
            <Field label="Free standard delivery over"><input type="number" step="0.01" className="admin-input" {...register("shipping.freeThreshold", { valueAsNumber: true })} /></Field>
            <Field label="Standard delivery time"><input className="admin-input" {...register("shipping.standardDays")} /></Field>
            <Field label="Express delivery time"><input className="admin-input" {...register("shipping.expressDays")} /></Field>
            <div />
            <Field label="Tax label"><input className="admin-input" {...register("tax.label")} /></Field>
            <Field label="Tax rate (%)"><input type="number" step="0.01" className="admin-input" {...register("tax.rate", { valueAsNumber: true })} /></Field>
            <div className="flex items-end pb-2"><Controller control={control} name="tax.inclusive" render={({ field }) => <Toggle checked={!!field.value} onChange={field.onChange} label="Prices include tax" />} /></div>
          </div>
        </section>
      )}

      {has("payment") && (
        <section className="admin-card">
          <h2 className="mb-4 font-semibold">Payment methods</h2>
          <div className="space-y-3">
            <Controller control={control} name="payment.codEnabled" render={({ field }) => <Toggle checked={!!field.value} onChange={field.onChange} label="Cash / card on delivery" />} />
            <Controller control={control} name="payment.bankTransferEnabled" render={({ field }) => <Toggle checked={!!field.value} onChange={field.onChange} label="Bank transfer" />} />
            <Field label="Bank transfer details (shown at checkout)"><textarea rows={4} className="admin-input" {...register("payment.bankDetails")} /></Field>
            <Controller control={control} name="payment.cardEnabled" render={({ field }) => <Toggle checked={!!field.value} onChange={field.onChange} label="Online card payments (Stripe)" />} />
            <p className="text-xs text-gray-500">Card payments only appear at checkout when this is on <strong>and</strong> <code>STRIPE_SECRET_KEY</code> is set in the server environment. Secret keys are never stored in the database.</p>
          </div>
        </section>
      )}

      <div className="flex justify-end"><button disabled={isSubmitting} className="btn-navy">{isSubmitting ? "Saving…" : "Save settings"}</button></div>
    </form>
  );
}
