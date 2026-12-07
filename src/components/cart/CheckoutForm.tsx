"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Lock } from "lucide-react";
import { checkoutSchema } from "@/lib/validation";
import { useCart } from "@/store/cart";
import { useCartQuote } from "@/hooks/useCartQuote";
import { useMoney, useSettings } from "@/hooks/useSettings";

const formSchema = checkoutSchema.omit({ items: true });
type FormValues = z.input<typeof formSchema>;

const EMIRATES = ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Umm Al Quwain", "Ras Al Khaimah", "Fujairah"];

interface Method { id: "cod" | "bank_transfer" | "card"; label: string; description: string }

export function CheckoutForm({ paymentMethods }: { paymentMethods: Method[] }) {
  const router = useRouter();
  const settings = useSettings();
  const money = useMoney();
  const clear = useCart((s) => s.clear);
  const [serverError, setServerError] = useState<string | null>(null);
  const [details, setDetails] = useState<string[]>([]);

  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      shippingMethod: "standard",
      paymentMethod: paymentMethods[0]?.id ?? "cod",
      address: { country: "United Arab Emirates", emirate: "Dubai" },
    },
  });
  const shippingMethod = watch("shippingMethod");
  const paymentMethod = watch("paymentMethod");
  const { quote, items, hydrated } = useCartQuote(shippingMethod);

  if (hydrated && !items.length) {
    return (
      <div className="card mt-8 py-16 text-center">
        <p className="text-lg font-semibold">Your cart is empty</p>
        <Link href="/products" className="btn-primary mt-5">Browse products</Link>
      </div>
    );
  }

  async function onSubmit(values: FormValues) {
    setServerError(null);
    setDetails([]);
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...values,
        items: items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          selections: i.selections,
          designFileId: i.design?.fileId ?? null,
          designRequested: i.designRequested,
          notes: i.notes ?? "",
        })),
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setServerError(json.error || "Could not place your order. Please try again.");
      if (Array.isArray(json.details)) setDetails(json.details);
      return;
    }
    clear();
    if (json.redirectUrl) window.location.href = json.redirectUrl;
    // wa=1: the confirmation page opens WhatsApp with the order details.
    else router.push(`/order-confirmation/${json.orderNumber}?token=${json.token}&wa=1`);
  }

  const err = (path: string) => {
    const parts = path.split(".");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let e: any = errors;
    for (const p of parts) e = e?.[p];
    return e?.message ? <p className="field-error">{String(e.message)}</p> : null;
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]" noValidate>
      <div className="space-y-6">
        <section className="card p-6">
          <h2 className="text-lg font-bold">1. Contact details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="name">Full name *</label><input id="name" className="input" autoComplete="name" {...register("contact.name")} />{err("contact.name")}</div>
            <div><label className="label" htmlFor="email">Email *</label><input id="email" type="email" className="input" autoComplete="email" {...register("contact.email")} />{err("contact.email")}</div>
            <div><label className="label" htmlFor="phone">Phone *</label><input id="phone" type="tel" className="input" autoComplete="tel" placeholder="+971 5x xxx xxxx" {...register("contact.phone")} />{err("contact.phone")}</div>
            <div><label className="label" htmlFor="company">Company</label><input id="company" className="input" autoComplete="organization" {...register("contact.company")} /></div>
          </div>
        </section>

        <section className="card p-6">
          <h2 className="text-lg font-bold">2. Delivery address</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><label className="label" htmlFor="line1">Address *</label><input id="line1" className="input" autoComplete="address-line1" placeholder="Building, street" {...register("address.line1")} />{err("address.line1")}</div>
            <div className="sm:col-span-2"><label className="label" htmlFor="line2">Apartment / office (optional)</label><input id="line2" className="input" autoComplete="address-line2" {...register("address.line2")} /></div>
            <div><label className="label" htmlFor="city">City / Area *</label><input id="city" className="input" autoComplete="address-level2" {...register("address.city")} />{err("address.city")}</div>
            <div>
              <label className="label" htmlFor="emirate">Emirate *</label>
              <select id="emirate" className="input" {...register("address.emirate")}>
                {EMIRATES.map((e) => <option key={e}>{e}</option>)}
              </select>
            </div>
            <div><label className="label" htmlFor="country">Country *</label><input id="country" className="input" autoComplete="country-name" {...register("address.country")} />{err("address.country")}</div>
            <div><label className="label" htmlFor="postal">P.O. Box / Postal code</label><input id="postal" className="input" {...register("address.postalCode")} /></div>
          </div>
        </section>

        <section className="card p-6">
          <h2 className="text-lg font-bold">3. Delivery method</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {(["standard", "express"] as const).map((m) => (
              <label key={m} className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 ${shippingMethod === m ? "border-navy-700 bg-navy-50" : "border-gray-200"}`}>
                <input type="radio" value={m} {...register("shippingMethod")} className="mt-1 accent-navy-700" />
                <span>
                  <span className="block font-semibold capitalize">{m}</span>
                  <span className="block text-sm text-ink-500">{m === "standard" ? settings.shipping.standardDays : settings.shipping.expressDays}</span>
                  <span className="mt-1 block text-sm font-semibold">
                    {m === "standard"
                      ? settings.shipping.freeThreshold > 0
                        ? `${money(settings.shipping.standardCharge)} · free over ${money(settings.shipping.freeThreshold)}`
                        : money(settings.shipping.standardCharge)
                      : money(settings.shipping.expressCharge)}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </section>

        <section className="card p-6">
          <h2 className="text-lg font-bold">4. Payment</h2>
          {paymentMethods.length === 0 ? (
            <p className="mt-3 text-sm text-red-700">Online ordering is temporarily unavailable. Please contact us.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {paymentMethods.map((m) => (
                <label key={m.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 ${paymentMethod === m.id ? "border-navy-700 bg-navy-50" : "border-gray-200"}`}>
                  <input type="radio" value={m.id} {...register("paymentMethod")} className="mt-1 accent-navy-700" />
                  <span>
                    <span className="block font-semibold">{m.label}</span>
                    <span className="block text-sm text-ink-500">{m.description}</span>
                    {m.id === "bank_transfer" && paymentMethod === "bank_transfer" && settings.payment.bankDetails && (
                      <pre className="mt-2 rounded-lg bg-white p-3 font-sans text-xs whitespace-pre-wrap text-ink-700">{settings.payment.bankDetails}</pre>
                    )}
                  </span>
                </label>
              ))}
            </div>
          )}
          <label className="label mt-5" htmlFor="notes">Order notes (optional)</label>
          <textarea id="notes" rows={3} className="input" {...register("notes")} />
        </section>
      </div>

      <aside className="card h-fit p-6 lg:sticky lg:top-44">
        <h2 className="text-lg font-bold">Order summary</h2>
        <ul className="mt-4 divide-y text-sm">
          {items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block truncate font-medium">{i.name}</span>
                <span className="block text-xs text-ink-500">Qty {i.quantity.toLocaleString()} · {Object.values(i.selectionLabels).join(" · ")}</span>
              </span>
              <span className="font-semibold whitespace-nowrap">{money(i.total)}</span>
            </li>
          ))}
        </ul>
        {quote && (
          <dl className="mt-3 space-y-2 border-t pt-3 text-sm">
            <div className="flex justify-between"><dt className="text-ink-500">Subtotal</dt><dd>{money(quote.totals.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-500">Delivery</dt><dd>{quote.totals.shipping === 0 ? "Free" : money(quote.totals.shipping)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-500">{settings.tax.label} ({settings.tax.rate}%)</dt><dd>{money(quote.totals.tax)}</dd></div>
            <div className="flex justify-between border-t pt-3 text-lg font-bold"><dt>Total</dt><dd>{money(quote.totals.total)}</dd></div>
          </dl>
        )}
        <label className="mt-5 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-navy-700" {...register("acceptTerms")} />
          <span>I agree to the <Link href="/terms-and-conditions" target="_blank" className="text-brand-600 underline">Terms & Conditions</Link> and <Link href="/privacy-policy" target="_blank" className="text-brand-600 underline">Privacy Policy</Link>.</span>
        </label>
        {err("acceptTerms")}
        {serverError && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
            {serverError}
            {details.length > 0 && <ul className="mt-1 list-disc pl-5">{details.map((d) => <li key={d}>{d}</li>)}</ul>}
          </div>
        )}
        <button type="submit" disabled={isSubmitting || !paymentMethods.length} className="btn-primary mt-5 w-full !py-3 text-base">
          {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Lock className="h-4 w-4" />} Place Order
        </button>
      </aside>
    </form>
  );
}
