"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Zap } from "lucide-react";
import { calculatePrice, defaultSelections } from "@/lib/pricing";
import { useMoney } from "@/hooks/useSettings";
import type { OptionGroup, ProductPricing } from "@/types";

export interface QuickProduct {
  _id: string;
  name: string;
  slug: string;
  options: OptionGroup[];
  pricing: ProductPricing;
}

/** "Instant price in 3 clicks": product → quantity → primary option. */
export function QuickOrder({ products }: { products: QuickProduct[] }) {
  const router = useRouter();
  const money = useMoney();
  const [productId, setProductId] = useState(products[0]?._id ?? "");
  const product = products.find((p) => p._id === productId);
  const presets = product?.pricing.quantityPresets.length ? product.pricing.quantityPresets : [product?.pricing.minQuantity ?? 1];
  const [qty, setQty] = useState<number>(presets[Math.min(2, presets.length - 1)]);
  // The "headline" option: finish when available, otherwise the first option group.
  const mainGroup = product?.options.find((g) => g.key === "finish") ?? product?.options[0];
  const [choice, setChoice] = useState(mainGroup?.choices[0]?.value ?? "");

  function changeProduct(id: string) {
    setProductId(id);
    const p = products.find((x) => x._id === id);
    if (!p) return;
    const pr = p.pricing.quantityPresets.length ? p.pricing.quantityPresets : [p.pricing.minQuantity];
    setQty(pr[Math.min(2, pr.length - 1)]);
    const g = p.options.find((o) => o.key === "finish") ?? p.options[0];
    setChoice(g?.choices[0]?.value ?? "");
  }

  const selections = useMemo(() => {
    if (!product) return {};
    const s = defaultSelections(product.options);
    if (mainGroup && choice) s[mainGroup.key] = choice;
    return s;
  }, [product, mainGroup, choice]);

  const price = product
    ? calculatePrice({ pricing: product.pricing, options: product.options, selections, quantity: qty })
    : null;

  function go() {
    if (!product) return;
    const params = new URLSearchParams({ qty: String(qty) });
    Object.entries(selections).forEach(([k, v]) => params.set(`o_${k}`, v));
    router.push(`/product/${product.slug}?${params}`);
  }

  if (!products.length) return null;
  return (
    <div className="card neon-border p-5" data-spot>
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-navy-600 to-violet-brand shadow-glow"><Zap className="h-4 w-4 fill-white text-white" /></span> Quick Order
      </h2>
      <p className="mt-0.5 text-xs text-ink-500">Get an instant price in 3 clicks</p>
      <div className="mt-4 space-y-2.5">
        <label className="sr-only" htmlFor="qo-product">Product</label>
        <select id="qo-product" className="input" value={productId} onChange={(e) => changeProduct(e.target.value)}>
          {products.map((p) => (
            <option key={p._id} value={p._id}>Product: {p.name}</option>
          ))}
        </select>
        <label className="sr-only" htmlFor="qo-qty">Quantity</label>
        <select id="qo-qty" className="input" value={qty} onChange={(e) => setQty(Number(e.target.value))}>
          {presets.map((q) => (
            <option key={q} value={q}>Quantity: {q.toLocaleString()}</option>
          ))}
        </select>
        {mainGroup && (
          <>
            <label className="sr-only" htmlFor="qo-opt">{mainGroup.name}</label>
            <select id="qo-opt" className="input" value={choice} onChange={(e) => setChoice(e.target.value)}>
              {mainGroup.choices.map((c) => (
                <option key={c.value} value={c.value}>{mainGroup.name}: {c.label}</option>
              ))}
            </select>
          </>
        )}
      </div>
      <div className="mt-5 flex items-center justify-between">
        <p className="text-xl font-extrabold">{price ? money(price.total) : "—"}</p>
        <button onClick={go} className="btn-primary !rounded-full">Continue →</button>
      </div>
    </div>
  );
}
