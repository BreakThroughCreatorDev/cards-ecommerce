"use client";
import Link from "next/link";
import { Glyph } from "@/components/ui/Glyph";
import { AlertTriangle, FileText, Loader2, Palette, Pencil, Trash2 } from "lucide-react";
import { useCart } from "@/store/cart";
import { useCartQuote } from "@/hooks/useCartQuote";
import { useMoney, useSettings } from "@/hooks/useSettings";
import { ProductImage } from "@/components/product/ProductImage";
import { calculateCartTotals } from "@/lib/pricing";

export function CartView() {
  const { quote, loading, items, hydrated } = useCartQuote();
  const { update, remove } = useCart();
  const settings = useSettings();
  const money = useMoney();

  if (!hydrated) return <div className="mt-10 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-navy-700" /></div>;
  if (!items.length) {
    return (
      <div className="card mt-8 flex flex-col items-center py-16 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-navy-50 text-navy-600"><Glyph value="cart" className="h-10 w-10" /></span>
        <p className="mt-4 text-lg font-semibold">Your cart is empty</p>
        <p className="mt-1 text-sm text-ink-500">Browse our products and start customising.</p>
        <Link href="/products" className="btn-primary mt-6">Start shopping</Link>
      </div>
    );
  }

  const subtotal = items.reduce((s, i, idx) => s + (quote?.lines[idx]?.errors.length ? 0 : i.total), 0);
  const totals = quote?.totals ?? calculateCartTotals(subtotal, settings, "standard", items.length);
  const hasErrors = quote?.lines.some((l) => l.errors.length) ?? false;

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
      <ul className="space-y-4">
        {items.map((item, idx) => {
          const errors = quote?.lines[idx]?.errors ?? [];
          return (
            <li key={item.id} className={`card flex flex-col gap-4 p-4 sm:flex-row ${errors.length ? "border-red-300" : ""}`}>
              <Link href={`/product/${item.slug}`} className="h-28 w-full shrink-0 overflow-hidden rounded-xl sm:w-28">
                <ProductImage src={item.image} alt={item.name} iconClass="text-5xl" />
              </Link>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/product/${item.slug}`} className="font-semibold hover:text-navy-700">{item.name}</Link>
                  <p className="text-lg font-bold whitespace-nowrap">{money(item.total)}</p>
                </div>
                <dl className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-ink-500">
                  {Object.entries(item.selectionLabels).map(([k, v]) => (
                    <div key={k}><dt className="inline">{k}: </dt><dd className="inline font-medium text-ink-700">{v}</dd></div>
                  ))}
                  <div><dt className="inline">Unit: </dt><dd className="inline font-medium text-ink-700">{money(item.unitPrice)}</dd></div>
                </dl>
                <div className="mt-2 text-xs">
                  {item.design ? (
                    <a href={item.design.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-1 font-medium text-emerald-800 hover:underline">
                      <FileText className="h-3.5 w-3.5" /> {item.design.name}
                    </a>
                  ) : item.designRequested ? (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-navy-50 px-2 py-1 font-medium text-navy-700"><Palette className="h-3.5 w-3.5" /> Design requested</span>
                  ) : (
                    <span className="rounded-md bg-surface px-2 py-1 text-ink-500">Artwork to be sent later</span>
                  )}
                  {item.notes && <p className="mt-1.5 text-ink-500">Note: {item.notes}</p>}
                </div>
                {errors.length > 0 && (
                  <p className="mt-2 flex items-start gap-1.5 text-sm text-red-700"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{errors.join(" ")}</p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-sm">
                    Qty
                    <input
                      type="number"
                      min={1}
                      defaultValue={item.quantity}
                      key={item.quantity}
                      onBlur={(e) => {
                        const q = Math.max(1, Math.floor(Number(e.target.value) || 1));
                        if (q !== item.quantity) update(item.id, { quantity: q });
                      }}
                      className="w-24 rounded-lg border border-ink-300 px-2 py-1.5 text-sm"
                    />
                  </label>
                  <Link href={`/product/${item.slug}?edit=${item.id}`} className="flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
                    <Pencil className="h-3.5 w-3.5" /> Edit options
                  </Link>
                  <button onClick={() => remove(item.id)} className="flex items-center gap-1 text-sm font-medium text-red-600 hover:underline">
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <aside className="card h-fit p-6 lg:sticky lg:top-44">
        <h2 className="text-lg font-bold">Order summary</h2>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-ink-500">Subtotal ({items.length} item{items.length > 1 ? "s" : ""})</dt><dd>{money(totals.subtotal)}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-500">Delivery (standard)</dt><dd>{totals.shipping === 0 ? "Free" : money(totals.shipping)}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-500">{settings.tax.label} ({settings.tax.rate}%{settings.tax.inclusive ? " incl." : ""})</dt><dd>{money(totals.tax)}</dd></div>
          <div className="flex justify-between border-t pt-3 text-base font-bold"><dt>Total</dt><dd>{money(totals.total)}</dd></div>
        </dl>
        {totals.freeShippingRemaining > 0 && (
          <p className="mt-3 rounded-lg bg-accent-50 p-2.5 text-xs text-ink-700">
            Add <strong>{money(totals.freeShippingRemaining)}</strong> more for free standard delivery.
          </p>
        )}
        {hasErrors && <p className="mt-3 text-sm text-red-700">Please fix the highlighted items before checkout.</p>}
        <Link
          href={hasErrors ? "#" : "/checkout"}
          aria-disabled={hasErrors}
          className={`btn-primary mt-5 w-full !py-3 ${hasErrors ? "pointer-events-none opacity-50" : ""}`}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Proceed to Checkout
        </Link>
        <Link href="/products" className="mt-3 block text-center text-sm text-brand-600 hover:underline">Continue shopping</Link>
      </aside>
    </div>
  );
}
