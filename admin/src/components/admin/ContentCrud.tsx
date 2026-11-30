"use client";
/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { bannerSchema, faqSchema, promotionSchema, testimonialSchema } from "@/lib/validation";
import { adminApi } from "@/lib/adminClient";
import { Badge, ConfirmDelete, ImageField, Modal, Toggle, useToast } from "./ui";

type FieldDef =
  | { name: string; label: string; type: "text" | "textarea" | "number" | "color" | "image" | "toggle" | "date"; full?: boolean; placeholder?: string }
  | { name: string; label: string; type: "select"; options: { value: string; label: string }[]; full?: boolean };

type Resource = "banners" | "testimonials" | "promotions" | "faqs";

const SCHEMAS = { banners: bannerSchema, testimonials: testimonialSchema, promotions: promotionSchema, faqs: faqSchema };

export const FIELDS: Record<Resource, FieldDef[]> = {
  banners: [
    { name: "title", label: "Headline *", type: "text", full: true },
    { name: "subtitle", label: "Sub-text", type: "textarea", full: true },
    { name: "badge", label: "Badge text", type: "text", placeholder: "This week's offer · 20% off" },
    { name: "order", label: "Sort order", type: "number" },
    { name: "ctaLabel", label: "Primary button label", type: "text" },
    { name: "ctaLink", label: "Primary button link", type: "text", placeholder: "/product/business-cards" },
    { name: "secondaryCtaLabel", label: "Secondary button label", type: "text" },
    { name: "secondaryCtaLink", label: "Secondary button link", type: "text" },
    { name: "theme", label: "Colour theme", type: "select", options: ["blue", "dark", "orange", "green", "purple"].map((v) => ({ value: v, label: v })) },
    { name: "illustration", label: "Illustration", type: "select", options: ["cards", "apparel", "packaging", "signage", "none"].map((v) => ({ value: v, label: v })) },
    { name: "image", label: "Banner photo (shown on the right; portrait or square works best)", type: "image", full: true },
    { name: "isActive", label: "Active", type: "toggle" },
  ],
  testimonials: [
    { name: "name", label: "Customer name *", type: "text" },
    { name: "rating", label: "Rating (1–5)", type: "number" },
    { name: "role", label: "Role", type: "text" },
    { name: "company", label: "Company", type: "text" },
    { name: "quote", label: "Quote *", type: "textarea", full: true },
    { name: "avatar", label: "Photo (optional)", type: "image", full: true },
    { name: "order", label: "Sort order", type: "number" },
    { name: "isActive", label: "Active", type: "toggle" },
  ],
  promotions: [
    { name: "title", label: "Title *", type: "text" },
    { name: "icon", label: "Icon (emoji)", type: "text" },
    { name: "description", label: "Description", type: "textarea", full: true },
    { name: "code", label: "Promo code (display)", type: "text" },
    { name: "link", label: "Link", type: "text", placeholder: "/products" },
    { name: "color", label: "Background colour", type: "color" },
    { name: "order", label: "Sort order", type: "number" },
    { name: "startsAt", label: "Starts (optional)", type: "date" },
    { name: "endsAt", label: "Ends (optional)", type: "date" },
    { name: "isActive", label: "Active", type: "toggle" },
  ],
  faqs: [
    { name: "question", label: "Question *", type: "text", full: true },
    { name: "answer", label: "Answer *", type: "textarea", full: true },
    { name: "group", label: "Group", type: "text", placeholder: "Ordering, Artwork, Delivery, Payment…" },
    { name: "order", label: "Sort order", type: "number" },
    { name: "isActive", label: "Active", type: "toggle" },
  ],
};

const DEFAULTS: Record<Resource, Record<string, unknown>> = {
  banners: { title: "", subtitle: "", badge: "", ctaLabel: "Shop now", ctaLink: "/products", secondaryCtaLabel: "", secondaryCtaLink: "", image: "", theme: "blue", illustration: "cards", order: 0, isActive: true },
  testimonials: { name: "", role: "", company: "", quote: "", rating: 5, avatar: "", order: 0, isActive: true },
  promotions: { title: "", description: "", code: "", link: "", icon: "🏷️", color: "#fff4e6", order: 0, isActive: true, startsAt: null, endsAt: null },
  faqs: { question: "", answer: "", group: "General", order: 0, isActive: true },
};

type Item = Record<string, unknown> & { _id: string };

function summary(resource: Resource, it: Item) {
  switch (resource) {
    case "banners": return { title: String(it.title), sub: `${it.ctaLabel || ""} → ${it.ctaLink || ""}`, img: it.image as string };
    case "testimonials": return { title: `${it.name} · ${"★".repeat(Number(it.rating))}`, sub: String(it.quote), img: it.avatar as string };
    case "promotions": return { title: `${it.icon} ${it.title}`, sub: String(it.description), img: "" };
    case "faqs": return { title: String(it.question), sub: `${it.group} — ${String(it.answer).slice(0, 120)}`, img: "" };
  }
}

export function ContentCrud({ resource, items, label }: { resource: Resource; items: Item[]; label: string }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<Item | "new" | null>(null);

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button className="btn-navy !py-2" onClick={() => setEditing("new")}><Plus className="h-4 w-4" /> Add {label}</button>
      </div>
      <ul className="admin-card divide-y !p-0">
        {items.length === 0 && <li className="p-6 text-sm text-gray-500">Nothing here yet.</li>}
        {items.map((it) => {
          const s = summary(resource, it);
          return (
            <li key={it._id} className="flex items-center gap-4 p-4">
              {s.img && <img src={s.img} alt="" className="h-12 w-12 rounded object-cover" />}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{s.title}</p>
                <p className="truncate text-sm text-gray-500">{s.sub}</p>
              </div>
              <span className="text-xs text-gray-400">#{String(it.order ?? "")}</span>
              <Badge value={it.isActive ? "active" : "inactive"} />
              <button onClick={() => setEditing(it)} className="rounded-md p-1.5 text-navy-700 hover:bg-navy-50" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
              <ConfirmDelete label="" onConfirm={async () => { try { await adminApi(`/api/admin/content/${resource}/${it._id}`, "DELETE"); toast("success", "Deleted"); router.refresh(); } catch (e) { toast("error", (e as Error).message); } }} />
            </li>
          );
        })}
      </ul>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? `Add ${label}` : `Edit ${label}`} wide>
        {editing && (
          <ItemForm
            resource={resource}
            item={editing === "new" ? null : editing}
            onDone={() => { setEditing(null); router.refresh(); }}
          />
        )}
      </Modal>
    </div>
  );
}

function ItemForm({ resource, item, onDone }: { resource: Resource; item: Item | null; onDone: () => void }) {
  const toast = useToast();
  const initial = { ...DEFAULTS[resource], ...(item ?? {}) } as Record<string, unknown>;
  for (const k of ["startsAt", "endsAt"]) if (typeof initial[k] === "string") initial[k] = (initial[k] as string).slice(0, 10);
  const { register, control, handleSubmit, formState: { errors, isSubmitting } } = useForm<Record<string, unknown>>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(SCHEMAS[resource] as any),
    defaultValues: initial,
  });

  async function onSubmit(values: Record<string, unknown>) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { _id, __v, createdAt, updatedAt, ...body } = values;
      for (const k of ["startsAt", "endsAt"]) if (k in body && !body[k]) body[k] = null;
      await adminApi(item ? `/api/admin/content/${resource}/${item._id}` : `/api/admin/content/${resource}`, item ? "PUT" : "POST", body);
      toast("success", "Saved");
      onDone();
    } catch (e) { toast("error", (e as Error).message); }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
      {FIELDS[resource].map((f) => {
        const err = errors[f.name]?.message as string | undefined;
        const wrap = (node: React.ReactNode) => (
          <div key={f.name} className={f.full ? "sm:col-span-2" : ""}>{node}{err && <p className="field-error">{err}</p>}</div>
        );
        switch (f.type) {
          case "textarea": return wrap(<><label className="admin-label">{f.label}</label><textarea rows={3} className="admin-input" {...register(f.name)} /></>);
          case "number": return wrap(<><label className="admin-label">{f.label}</label><input type="number" className="admin-input" {...register(f.name, { valueAsNumber: true })} /></>);
          case "color": return wrap(<><label className="admin-label">{f.label}</label><input type="color" className="h-9 w-16 rounded border" {...register(f.name)} /></>);
          case "date": return wrap(<><label className="admin-label">{f.label}</label><input type="date" className="admin-input" {...register(f.name)} /></>);
          case "select": return wrap(<><label className="admin-label">{f.label}</label><select className="admin-input capitalize" {...register(f.name)}>{f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></>);
          case "image": return wrap(<Controller control={control} name={f.name} render={({ field }) => <ImageField value={(field.value as string) ?? ""} onChange={field.onChange} label={f.label} />} />);
          case "toggle": return wrap(<Controller control={control} name={f.name} render={({ field }) => <Toggle checked={!!field.value} onChange={field.onChange} label={f.label} />} />);
          default: return wrap(<><label className="admin-label">{f.label}</label><input className="admin-input" placeholder={"placeholder" in f ? f.placeholder : undefined} {...register(f.name)} /></>);
        }
      })}
      <div className="flex justify-end border-t pt-4 sm:col-span-2">
        <button disabled={isSubmitting} className="btn-navy !py-2">{isSubmitting ? "Saving…" : "Save"}</button>
      </div>
    </form>
  );
}
