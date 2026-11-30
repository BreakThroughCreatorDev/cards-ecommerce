"use client";
import Link from "next/link";
import { storeLink } from "@/lib/storeUrl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, FormProvider, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, ExternalLink, Save, Trash2 } from "lucide-react";
import { productSchema } from "@/lib/validation";
import { adminApi } from "@/lib/adminClient";
import { slugify } from "@/utils/format";
import { MultiImageField, Toggle, useToast } from "./ui";
import { OptionsSection, PricePreview, PricingSection } from "./PricingSections";

type Values = z.input<typeof productSchema>;
type CategoryOption = { _id: string; label: string; depth: number };

const TABS = ["Basics", "Images", "Options & Pricing", "Details & FAQs", "Visibility"] as const;

export function ProductForm({ product, categories, currency }: { product?: Values & { _id: string }; categories: CategoryOption[]; currency: string }) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Basics");
  const methods = useForm<Values>({
    resolver: zodResolver(productSchema),
    defaultValues: product ?? {
      name: "", slug: "", sku: "", category: "", images: [], shortDescription: "", description: "", specifications: [], faqs: [], options: [],
      pricing: { basePrice: 1, minQuantity: 1, quantityStep: 1, quantityPresets: [], quantityTiers: [], setupFee: 0, designFee: 50, discountPercent: 0 },
      deliveryTime: { minDays: 2, maxDays: 4 }, allowUpload: true, allowDesignRequest: true, designOnline: false, isFeatured: false, isActive: true, inStock: true, tags: [],
    },
  });
  const { register, handleSubmit, control, setValue, formState: { errors, isSubmitting } } = methods;
  const specs = useFieldArray({ control, name: "specifications" });
  const faqs = useFieldArray({ control, name: "faqs" });

  async function onSubmit(v: Values) {
    try {
      if (product) {
        await adminApi(`/api/admin/products/${product._id}`, "PUT", v);
        toast("success", "Product saved");
        router.refresh();
      } else {
        const res = await adminApi<{ _id: string }>("/api/admin/products", "POST", v);
        toast("success", "Product created");
        router.replace(`/admin/products/${res._id}`);
      }
    } catch (e) { toast("error", (e as Error).message); }
  }

  async function onDelete() {
    if (!product || !window.confirm(`Delete “${product.name}”? This cannot be undone.`)) return;
    try {
      await adminApi(`/api/admin/products/${product._id}`, "DELETE");
      toast("success", "Product deleted");
      router.replace("/admin/products");
      router.refresh();
    } catch (e) { toast("error", (e as Error).message); }
  }

  // Jump to the first tab with an error so validation failures are visible.
  function onInvalid(errs: typeof errors) {
    if (errs.name || errs.slug || errs.category || errs.shortDescription || errs.description) setTab("Basics");
    else if (errs.images) setTab("Images");
    else if (errs.pricing || errs.options) setTab("Options & Pricing");
    else if (errs.specifications || errs.faqs) setTab("Details & FAQs");
    else setTab("Visibility");
    toast("error", "Please fix the highlighted fields");
  }

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit, onInvalid)}>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/admin/products" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-navy-700"><ArrowLeft className="h-4 w-4" /> Products</Link>
            <h1 className="mt-1 text-2xl font-bold">{product ? product.name : "New product"}</h1>
          </div>
          <div className="flex gap-2">
            {product && <a href={storeLink(`/product/${product.slug}`)} target="_blank" rel="noopener" className="btn-outline !py-2"><ExternalLink className="h-4 w-4" /> View</a>}
            {product && <button type="button" onClick={onDelete} className="btn-outline !py-2 !text-red-600"><Trash2 className="h-4 w-4" /> Delete</button>}
            <button disabled={isSubmitting} className="btn-navy !py-2"><Save className="h-4 w-4" /> {isSubmitting ? "Saving…" : "Save product"}</button>
          </div>
        </div>

        <div className="no-scrollbar mb-5 flex gap-1 overflow-x-auto border-b">
          {TABS.map((t) => (
            <button type="button" key={t} onClick={() => setTab(t)} className={`border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap ${tab === t ? "border-navy-700 text-navy-700" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
              {t}
            </button>
          ))}
        </div>

        <div className="admin-card">
          <div className={tab === "Basics" ? "space-y-4" : "hidden"}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="admin-label">Product name *</label>
                <input className="admin-input" {...register("name", { onChange: (e) => { if (!product) setValue("slug", slugify(e.target.value)); } })} />
                {errors.name && <p className="field-error">{errors.name.message}</p>}
              </div>
              <div>
                <label className="admin-label">URL slug *</label>
                <input className="admin-input" {...register("slug")} />
                {errors.slug && <p className="field-error">{errors.slug.message}</p>}
              </div>
              <div>
                <label className="admin-label">Category / subcategory *</label>
                <select className="admin-input" {...register("category")}>
                  <option value="">Select…</option>
                  {categories.map((c) => <option key={c._id} value={c._id}>{"— ".repeat(c.depth)}{c.label}</option>)}
                </select>
                {errors.category && <p className="field-error">Please choose a category</p>}
              </div>
              <div><label className="admin-label">SKU</label><input className="admin-input" {...register("sku")} /></div>
            </div>
            <div><label className="admin-label">Short description</label><input className="admin-input" maxLength={300} {...register("shortDescription")} /></div>
            <div><label className="admin-label">Full description</label><textarea rows={8} className="admin-input" {...register("description")} /><p className="mt-1 text-xs text-gray-500">Separate paragraphs with a blank line.</p></div>
            <div>
              <label className="admin-label">Tags (comma separated, used by search)</label>
              <Controller control={control} name="tags" render={({ field }) => (
                <input className="admin-input" defaultValue={(field.value ?? []).join(", ")} onBlur={(e) => field.onChange(e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} />
              )} />
            </div>
          </div>

          <div className={tab === "Images" ? "" : "hidden"}>
            <Controller control={control} name="images" render={({ field }) => <MultiImageField value={field.value ?? []} onChange={field.onChange} />} />
          </div>

          <div className={tab === "Options & Pricing" ? "space-y-8" : "hidden"}>
            <section><h2 className="mb-3 font-semibold">Pricing</h2><PricingSection currency={currency} /></section>
            <section><h2 className="mb-3 font-semibold">Options & customisation charges</h2><OptionsSection /></section>
            <PricePreview currency={currency} />
          </div>

          <div className={tab === "Details & FAQs" ? "space-y-8" : "hidden"}>
            <section>
              <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">Specifications</h2><button type="button" onClick={() => specs.append({ label: "", value: "" })} className="text-xs font-semibold text-navy-700 hover:underline">+ Add row</button></div>
              <div className="space-y-2">
                {specs.fields.map((f, i) => (
                  <div key={f.id} className="flex gap-2">
                    <input className="admin-input w-1/3" placeholder="Label" {...register(`specifications.${i}.label`)} />
                    <input className="admin-input flex-1" placeholder="Value" {...register(`specifications.${i}.value`)} />
                    <button type="button" onClick={() => specs.remove(i)} className="rounded p-2 text-red-600 hover:bg-red-50" aria-label="Remove"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            </section>
            <section>
              <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">FAQs</h2><button type="button" onClick={() => faqs.append({ question: "", answer: "" })} className="text-xs font-semibold text-navy-700 hover:underline">+ Add FAQ</button></div>
              <div className="space-y-3">
                {faqs.fields.map((f, i) => (
                  <div key={f.id} className="flex gap-2 rounded-lg border p-3">
                    <div className="flex-1 space-y-2">
                      <input className="admin-input" placeholder="Question" {...register(`faqs.${i}.question`)} />
                      <textarea rows={2} className="admin-input" placeholder="Answer" {...register(`faqs.${i}.answer`)} />
                    </div>
                    <button type="button" onClick={() => faqs.remove(i)} className="self-start rounded p-2 text-red-600 hover:bg-red-50" aria-label="Remove"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            </section>
            <section className="grid gap-4 sm:grid-cols-2">
              <div><label className="admin-label">Production time — min days</label><input type="number" className="admin-input" {...register("deliveryTime.minDays", { valueAsNumber: true })} /></div>
              <div><label className="admin-label">Production time — max days</label><input type="number" className="admin-input" {...register("deliveryTime.maxDays", { valueAsNumber: true })} />{errors.deliveryTime && <p className="field-error">{errors.deliveryTime.message || errors.deliveryTime.root?.message}</p>}</div>
            </section>
          </div>

          <div className={tab === "Visibility" ? "grid gap-5 sm:grid-cols-2" : "hidden"}>
            {([
              ["isActive", "Active (visible on website)"],
              ["isFeatured", "Featured on homepage"],
              ["inStock", "Available / in stock"],
              ["allowUpload", "Allow design upload"],
              ["allowDesignRequest", "Allow “Request a design”"],
              ["designOnline", "Design Online (future feature)"],
            ] as const).map(([name, label]) => (
              <Controller key={name} control={control} name={name} render={({ field }) => <Toggle checked={!!field.value} onChange={field.onChange} label={label} />} />
            ))}
          </div>
        </div>
      </form>
    </FormProvider>
  );
}
