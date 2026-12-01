"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ChevronDown, Pencil, Percent } from "lucide-react";
import { optionGroupSchema, pricingSchema } from "@/lib/validation";
import { adminApi } from "@/lib/adminClient";
import { formatPrice } from "@/utils/format";
import { OptionsSection, PricePreview, PricingSection } from "./PricingSections";
import { useToast } from "./ui";
import type { ProductDTO } from "@/types";

const rowSchema = z.object({ pricing: pricingSchema, options: z.array(optionGroupSchema) });
type RowValues = z.input<typeof rowSchema>;

function RowEditor({ product, currency, onSaved }: { product: ProductDTO; currency: string; onSaved: () => void }) {
  const toast = useToast();
  const methods = useForm<RowValues>({ resolver: zodResolver(rowSchema), defaultValues: { pricing: product.pricing, options: product.options } });
  const [tab, setTab] = useState<"base" | "options">("base");
  async function save(v: RowValues) {
    try {
      await adminApi(`/api/admin/products/${product._id}`, "PATCH", v);
      toast("success", `Pricing saved for ${product.name}`);
      onSaved();
    } catch (e) { toast("error", (e as Error).message); }
  }
  return (
    <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(save, () => toast("error", "Please fix the highlighted fields"))} className="space-y-5 bg-gray-50/60 p-5">
        <div className="flex gap-2">
          <button type="button" onClick={() => setTab("base")} className={`rounded-md px-3 py-1.5 text-sm font-medium ${tab === "base" ? "bg-navy-700 text-white" : "bg-white"}`}>Base, quantity & discounts</button>
          <button type="button" onClick={() => setTab("options")} className={`rounded-md px-3 py-1.5 text-sm font-medium ${tab === "options" ? "bg-navy-700 text-white" : "bg-white"}`}>Size / material / finish / customisation charges</button>
        </div>
        <div className={tab === "base" ? "" : "hidden"}><PricingSection currency={currency} /></div>
        <div className={tab === "options" ? "" : "hidden"}><OptionsSection /></div>
        <PricePreview currency={currency} />
        <div className="flex justify-end gap-2">
          <button disabled={methods.formState.isSubmitting} className="btn-navy !py-2">{methods.formState.isSubmitting ? "Saving…" : "Save pricing"}</button>
        </div>
      </form>
    </FormProvider>
  );
}

function BulkAdjust({ categories, onDone }: { categories: { _id: string; label: string; depth: number }[]; onDone: () => void }) {
  const toast = useToast();
  const [categoryId, setCategoryId] = useState("");
  const [field, setField] = useState("basePrice");
  const [mode, setMode] = useState("percent");
  const [value, setValue] = useState("5");
  const [busy, setBusy] = useState(false);
  async function apply() {
    const scope = categoryId ? categories.find((c) => c._id === categoryId)?.label : "ALL products";
    if (!window.confirm(`Apply to ${scope}? This changes live prices.`)) return;
    setBusy(true);
    try {
      const r = await adminApi<{ updated: number }>("/api/admin/pricing/bulk", "POST", { categoryId: categoryId || null, field, mode, value: Number(value) });
      toast("success", `Updated ${r.updated} products`);
      onDone();
    } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="admin-card mb-6">
      <p className="mb-3 flex items-center gap-2 font-semibold"><Percent className="h-4 w-4" /> Bulk price adjustment</p>
      <div className="flex flex-wrap items-end gap-3">
        <div><label className="admin-label">Scope</label>
          <select className="admin-input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">All products</option>
            {categories.map((c) => <option key={c._id} value={c._id}>{"— ".repeat(c.depth)}{c.label}</option>)}
          </select>
        </div>
        <div><label className="admin-label">Field</label>
          <select className="admin-input" value={field} onChange={(e) => setField(e.target.value)}>
            <option value="basePrice">Base price</option><option value="discountPercent">Sale discount %</option><option value="setupFee">Setup fee</option><option value="designFee">Design fee</option>
          </select>
        </div>
        <div><label className="admin-label">Action</label>
          <select className="admin-input" value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="percent">Change by %</option><option value="set">Set to value</option>
          </select>
        </div>
        <div className="w-28"><label className="admin-label">{mode === "percent" ? "Percent" : "Value"}</label><input type="number" step="0.01" className="admin-input" value={value} onChange={(e) => setValue(e.target.value)} /></div>
        <button type="button" onClick={apply} disabled={busy || value === ""} className="btn-navy !py-2">{busy ? "Applying…" : "Apply"}</button>
      </div>
    </div>
  );
}

export function PricingManager({ products, categories, currency }: { products: ProductDTO[]; categories: { _id: string; label: string; depth: number }[]; currency: string }) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <BulkAdjust categories={categories} onDone={() => router.refresh()} />
      <div className="admin-card overflow-x-auto !p-0">
        <table className="w-full min-w-[900px]">
          <thead className="border-b bg-gray-50">
            <tr><th className="th">Product</th><th className="th">Base / pc</th><th className="th">Min qty</th><th className="th">Qty tiers</th><th className="th">Options</th><th className="th">Sale</th><th className="th">Setup / Design fee</th><th className="th">From</th><th className="th" /></tr>
          </thead>
          <tbody className="divide-y">
            {products.map((p) => (
              <FragmentRow key={p._id} open={open === p._id}>
                <tr className="cursor-pointer hover:bg-gray-50" onClick={() => setOpen(open === p._id ? null : p._id)}>
                  <td className="td"><span className="font-medium text-gray-900">{p.name}</span><span className="block text-xs text-gray-400">{p.categoryInfo?.name}</span></td>
                  <td className="td">{formatPrice(p.pricing.basePrice, currency)}</td>
                  <td className="td">{p.pricing.minQuantity}</td>
                  <td className="td">{p.pricing.quantityTiers.length ? p.pricing.quantityTiers.map((t) => `${t.minQty}+ −${t.discountPercent}%`).join(", ") : "—"}</td>
                  <td className="td">{p.options.map((o) => o.name).join(", ") || "—"}</td>
                  <td className="td">{p.pricing.discountPercent ? `${p.pricing.discountPercent}%` : "—"}</td>
                  <td className="td">{formatPrice(p.pricing.setupFee, currency)} / {formatPrice(p.pricing.designFee, currency)}</td>
                  <td className="td font-semibold">{formatPrice(p.startingPrice ?? 0, currency)}</td>
                  <td className="td">
                    <div className="flex items-center gap-2">
                      <Link href={`/admin/products/${p._id}`} onClick={(e) => e.stopPropagation()} className="text-gray-400 hover:text-navy-700" title="Open full editor"><Pencil className="h-4 w-4" /></Link>
                      <ChevronDown className={`h-4 w-4 text-gray-400 transition ${open === p._id ? "rotate-180" : ""}`} />
                    </div>
                  </td>
                </tr>
                {open === p._id && (
                  <tr><td colSpan={9} className="p-0"><RowEditor product={p} currency={currency} onSaved={() => router.refresh()} /></td></tr>
                )}
              </FragmentRow>
            ))}
          </tbody>
        </table>
        {products.length === 0 && <p className="p-6 text-sm text-gray-500">No products found.</p>}
      </div>
    </>
  );
}

function FragmentRow({ children }: { children: React.ReactNode; open: boolean }) {
  return <>{children}</>;
}
