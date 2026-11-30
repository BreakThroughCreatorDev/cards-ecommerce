"use client";
import { useEffect, useState } from "react";
import { useCart } from "@/store/cart";
import type { CartTotals } from "@/lib/pricing";

interface QuoteLine { unitPrice: number; total: number; errors: string[] }
export interface CartQuote { lines: QuoteLine[]; totals: CartTotals }

/**
 * Re-prices the cart on the server whenever it changes so that what the customer sees
 * always matches what checkout will charge (prices/options may have changed in admin).
 */
export function useCartQuote(shippingMethod: "standard" | "express" = "standard") {
  const items = useCart((s) => s.items);
  const hydrated = useCart((s) => s.hydrated);
  const syncPrices = useCart((s) => s.syncPrices);
  const [quote, setQuote] = useState<CartQuote | null>(null);
  const [loading, setLoading] = useState(false);
  const key = JSON.stringify(items.map((i) => [i.productId, i.quantity, i.selections, i.design?.fileId, i.designRequested]));

  useEffect(() => {
    if (!hydrated) return;
    if (!items.length) { setQuote(null); return; }
    const ctrl = new AbortController();
    setLoading(true);
    fetch("/api/cart/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: ctrl.signal,
      body: JSON.stringify({
        shippingMethod,
        items: items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          selections: i.selections,
          designFileId: i.design?.fileId ?? null,
          designRequested: i.designRequested,
        })),
      }),
    })
      .then((r) => r.json())
      .then((q: CartQuote) => {
        if (!q.lines) return;
        setQuote(q);
        const changed = q.lines
          .map((l, idx) => ({ id: items[idx].id, unitPrice: l.unitPrice, total: l.total }))
          .filter((p, idx) => !q.lines[idx].errors.length && (p.total !== items[idx].total || p.unitPrice !== items[idx].unitPrice));
        if (changed.length) syncPrices(changed);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, hydrated, shippingMethod]);

  return { quote, loading, items, hydrated };
}
