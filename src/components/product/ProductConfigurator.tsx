"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock, Minus, Palette, Plus, ShoppingCart, Sparkles, Upload } from "lucide-react";
import { calculatePrice, defaultSelections } from "@/lib/pricing";
import { useCart } from "@/store/cart";
import { useMoney } from "@/hooks/useSettings";
import { DesignUploader } from "./DesignUploader";
import type { OptionGroup, ProductDTO, UploadedFileRef } from "@/types";

type DesignMode = "upload" | "request" | "later";

function OptionPicker({ group, value, onChange }: { group: OptionGroup; value: string; onChange: (v: string) => void }) {
  const money = useMoney();
  const hint = (c: OptionGroup["choices"][number]) =>
    !c.priceModifier ? "" : c.modifierType === "percent" ? `${c.priceModifier > 0 ? "+" : ""}${c.priceModifier}%` : c.modifierType === "flat" ? `+${money(c.priceModifier)}` : `+${money(c.priceModifier)}/pc`;

  if (group.type === "color") {
    const current = group.choices.find((c) => c.value === value);
    return (
      <fieldset>
        <legend className="label">{group.name}: <span className="font-normal text-ink-500">{current?.label}</span></legend>
        <div className="flex flex-wrap gap-2.5">
          {group.choices.map((c) => (
            <button
              type="button"
              key={c.value}
              onClick={() => onChange(c.value)}
              title={`${c.label} ${hint(c)}`}
              aria-label={c.label}
              aria-pressed={value === c.value}
              className={`h-9 w-9 rounded-full border-2 transition ${value === c.value ? "border-navy-700 ring-2 ring-navy-700 ring-offset-2" : "border-gray-300"}`}
              style={{ background: c.swatch || "#ccc" }}
            />
          ))}
        </div>
      </fieldset>
    );
  }
  if (group.choices.length > 6) {
    return (
      <div>
        <label className="label" htmlFor={`opt-${group.key}`}>{group.name}</label>
        <select id={`opt-${group.key}`} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
          {group.choices.map((c) => <option key={c.value} value={c.value}>{c.label} {hint(c) && `(${hint(c)})`}</option>)}
        </select>
      </div>
    );
  }
  return (
    <fieldset>
      <legend className="label">{group.name}</legend>
      <div className="flex flex-wrap gap-2">
        {group.choices.map((c) => (
          <button
            type="button"
            key={c.value}
            onClick={() => onChange(c.value)}
            aria-pressed={value === c.value}
            className={`chip ${value === c.value ? "chip-on" : "chip-off"}`}
          >
            {c.label}
            {hint(c) && <span className="ml-1.5 text-xs font-normal text-ink-500">{hint(c)}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function ProductConfigurator({ product }: { product: ProductDTO }) {
  const router = useRouter();
  const params = useSearchParams();
  const money = useMoney();
  const { items, add, update } = useCart();
  const editId = params.get("edit");
  const editing = items.find((i) => i.id === editId && i.productId === product._id);
  const { pricing, options } = product;

  // Initial state: cart line being edited → URL params (Quick Order) → defaults.
  const initial = useMemo(() => {
    const sel = defaultSelections(options);
    for (const g of options) {
      const v = params.get(`o_${g.key}`);
      if (v && g.choices.some((c) => c.value === v)) sel[g.key] = v;
    }
    const q = Number(params.get("qty"));
    return { sel, qty: q >= pricing.minQuantity ? q : pricing.quantityPresets[0] ?? pricing.minQuantity };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [selections, setSelections] = useState<Record<string, string>>(initial.sel);
  const [quantity, setQuantity] = useState<number>(initial.qty);
  const [qtyInput, setQtyInput] = useState(String(initial.qty));
  const [mode, setMode] = useState<DesignMode>(product.allowUpload ? "upload" : product.allowDesignRequest ? "request" : "later");
  const [design, setDesign] = useState<UploadedFileRef | null>(null);
  const [notes, setNotes] = useState("");
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load the cart line once the persisted cart has hydrated.
  useEffect(() => {
    if (!editing) return;
    setSelections({ ...defaultSelections(options), ...editing.selections });
    setQuantity(editing.quantity);
    setQtyInput(String(editing.quantity));
    setDesign(editing.design ?? null);
    setMode(editing.design ? "upload" : editing.designRequested ? "request" : "later");
    setNotes(editing.notes ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.id]);

  const designRequested = mode === "request";
  const price = calculatePrice({ pricing, options, selections, quantity, designRequested });
  const nextTier = [...pricing.quantityTiers].sort((a, b) => a.minQty - b.minQty).find((t) => t.minQty > quantity);

  function commitQty(raw: string) {
    let n = Math.floor(Number(raw) || 0);
    if (n < pricing.minQuantity) n = pricing.minQuantity;
    const step = pricing.quantityStep || 1;
    if (step > 1) n = Math.ceil(n / step) * step;
    setQuantity(n);
    setQtyInput(String(n));
  }

  function submit() {
    setError(null);
    if (!product.inStock) return setError("This product is currently out of stock.");
    if (price.belowMinimum) return setError(`Minimum order quantity is ${pricing.minQuantity}.`);
    if (mode === "upload" && !design) return setError("Please upload your design, or choose another design option.");
    const selectionLabels: Record<string, string> = {};
    for (const g of options) {
      const c = g.choices.find((x) => x.value === selections[g.key]);
      if (c) selectionLabels[g.name] = c.label;
    }
    const line = {
      productId: product._id,
      slug: product.slug,
      name: product.name,
      image: product.images[0],
      quantity: price.quantity,
      selections,
      selectionLabels,
      design: mode === "upload" ? design : null,
      designRequested,
      notes: notes.trim(),
      unitPrice: price.unitPrice,
      total: price.total,
    };
    if (editing) {
      update(editing.id, line);
      router.push("/cart");
    } else {
      add(line);
      setAdded(true);
      // Straight to the cart; the order is confirmed on WhatsApp after checkout.
      router.push("/cart");
    }
  }

  const delivery = product.deliveryTime;
  return (
    <div className="space-y-6">
      {options.map((g) => (
        <OptionPicker key={g.key} group={g} value={selections[g.key]} onChange={(v) => setSelections((s) => ({ ...s, [g.key]: v }))} />
      ))}

      {/* Quantity */}
      <div>
        <p className="label">Quantity <span className="font-normal text-ink-500">(min. {pricing.minQuantity})</span></p>
        {pricing.quantityPresets.length > 0 && (
          <div className="mb-2.5 flex flex-wrap gap-2">
            {pricing.quantityPresets.map((q) => (
              <button type="button" key={q} onClick={() => { setQuantity(q); setQtyInput(String(q)); }} className={`chip ${quantity === q ? "chip-on" : "chip-off"}`}>
                {q.toLocaleString()}
              </button>
            ))}
          </div>
        )}
        <div className="flex w-44 items-center overflow-hidden rounded-lg border border-ink-300">
          <button type="button" className="px-3 py-2.5 hover:bg-surface" aria-label="Decrease quantity" onClick={() => commitQty(String(quantity - (pricing.quantityStep || 1)))}>
            <Minus className="h-4 w-4" />
          </button>
          <input
            className="w-full border-x border-ink-300 py-2 text-center text-sm font-semibold outline-none"
            inputMode="numeric"
            value={qtyInput}
            onChange={(e) => setQtyInput(e.target.value.replace(/\D/g, ""))}
            onBlur={(e) => commitQty(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && commitQty((e.target as HTMLInputElement).value)}
            aria-label="Quantity"
          />
          <button type="button" className="px-3 py-2.5 hover:bg-surface" aria-label="Increase quantity" onClick={() => commitQty(String(quantity + (pricing.quantityStep || 1)))}>
            <Plus className="h-4 w-4" />
          </button>
        </div>
        {nextTier && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <Sparkles className="h-3.5 w-3.5" /> Order {nextTier.minQty.toLocaleString()}+ to save {nextTier.discountPercent}% per piece
          </p>
        )}
      </div>

      {/* Design */}
      <div>
        <p className="label">Your design</p>
        <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {product.allowUpload && (
            <button type="button" onClick={() => setMode("upload")} className={`chip flex items-center justify-center gap-1.5 ${mode === "upload" ? "chip-on" : "chip-off"}`}>
              <Upload className="h-4 w-4" /> Upload
            </button>
          )}
          {product.allowDesignRequest && (
            <button type="button" onClick={() => setMode("request")} className={`chip flex items-center justify-center gap-1.5 ${mode === "request" ? "chip-on" : "chip-off"}`}>
              <Palette className="h-4 w-4" /> Request
            </button>
          )}
          <button type="button" onClick={() => setMode("later")} className={`chip ${mode === "later" ? "chip-on" : "chip-off"}`}>
            Send later
          </button>
          <button type="button" disabled className="chip chip-off flex cursor-not-allowed items-center justify-center gap-1.5 opacity-60" title="Coming soon">
            <Sparkles className="h-4 w-4" /> Design Online
          </button>
        </div>
        {mode === "upload" && <DesignUploader value={design} onChange={setDesign} productId={product._id} />}
        {mode === "request" && (
          <p className="rounded-xl bg-navy-50 p-3 text-sm text-navy-800">
            Our designers will create your artwork and send a proof for approval.
            {pricing.designFee > 0 && <> Design fee: <strong>{money(pricing.designFee)}</strong>.</>}
          </p>
        )}
        {mode === "later" && (
          <p className="rounded-xl bg-surface p-3 text-sm text-ink-700">No problem — you can email your artwork after placing the order. We&apos;ll start once we receive it.</p>
        )}
        <textarea
          className="input mt-3"
          rows={2}
          placeholder="Notes for our team (text to print, size breakdown, colours…)"
          value={notes}
          maxLength={1000}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      {/* Price */}
      <div className="rounded-2xl border-2 border-navy-100 bg-navy-50/50 p-5">
        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between"><dt className="text-ink-500">Price per piece</dt><dd className="font-medium">{money(price.unitPrice)}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-500">Quantity</dt><dd className="font-medium">× {price.quantity.toLocaleString()}</dd></div>
          {price.tierDiscountPercent > 0 && (
            <div className="flex justify-between text-emerald-700"><dt>Volume discount</dt><dd>−{price.tierDiscountPercent}%</dd></div>
          )}
          {price.saleDiscountPercent > 0 && (
            <div className="flex justify-between text-emerald-700"><dt>Sale</dt><dd>−{price.saleDiscountPercent}%</dd></div>
          )}
          {price.flatFees > 0 && (
            <div className="flex justify-between"><dt className="text-ink-500">Setup / design fees</dt><dd className="font-medium">{money(price.flatFees)}</dd></div>
          )}
        </dl>
        <div className="mt-3 flex items-end justify-between border-t border-navy-100 pt-3">
          <span className="text-sm font-semibold">Total <span className="font-normal text-ink-500">(excl. VAT)</span></span>
          <span className="text-3xl font-extrabold text-navy-700" aria-live="polite">{money(price.total)}</span>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-500">
          <Clock className="h-3.5 w-3.5" /> Ready in {delivery.minDays}–{delivery.maxDays} working days after proof approval
        </p>
        {error && <p className="mt-3 rounded-lg bg-red-50 p-2.5 text-sm text-red-700" role="alert">{error}</p>}
        {added ? (
          <div className="mt-4 rounded-xl bg-emerald-50 p-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800"><CheckCircle2 className="h-4 w-4" /> Added to your cart</p>
            <div className="mt-3 flex gap-2">
              <Link href="/cart" className="btn-primary flex-1">View cart & checkout</Link>
              <button type="button" onClick={() => { setAdded(false); setDesign(null); setNotes(""); }} className="btn-outline">Add another</button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={submit} disabled={!product.inStock} className="btn-primary mt-4 w-full !py-3 text-base">
            <ShoppingCart className="h-5 w-5" /> {editing ? "Update cart item" : product.inStock ? "Add to Cart" : "Out of stock"}
          </button>
        )}
      </div>
    </div>
  );
}
