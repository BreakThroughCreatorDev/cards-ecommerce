import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { CheckCircle2, FileText } from "lucide-react";
import { WhatsAppConfirm } from "@/components/cart/WhatsAppConfirm";
import { connectDB } from "@/lib/db";
import { orderConfirmationMessage, whatsappLink, whatsappNumber } from "@/lib/whatsapp";
import { getOrderForConfirmation } from "@/services/checkout";
import { getSettings } from "@/services/settings";
import { formatDateTime, formatPrice } from "@/utils/format";

export const metadata: Metadata = { title: "Order Confirmed", robots: { index: false } };

const PAYMENT_LABEL: Record<string, string> = { cod: "Cash / Card on Delivery", bank_transfer: "Bank Transfer", card: "Card" };

export default async function OrderConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ orderNumber }, { token }] = await Promise.all([params, searchParams]);
  await connectDB();
  const [order, settings] = await Promise.all([getOrderForConfirmation(orderNumber, token ?? ""), getSettings()]);
  if (!order) notFound();
  const money = (n: number) => formatPrice(n, order.currency);

  // WhatsApp confirmation: the customer sends the full order to the shop's WhatsApp number.
  const waNumber = whatsappNumber(settings.contact.whatsapp);
  let waLink: string | null = null;
  if (waNumber) {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const origin = host ? `${h.get("x-forwarded-proto") ?? "http"}://${host}` : process.env.NEXT_PUBLIC_SITE_URL || "";
    const abs = (u: string) => (u.startsWith("http") ? u : `${origin}${u}`);
    for (const i of order.items) if (i.design) i.design.url = abs(i.design.url);
    waLink = whatsappLink(
      waNumber,
      orderConfirmationMessage(order, {
        siteName: settings.siteName,
        money,
        taxLabel: settings.tax.label,
        paymentLabel: PAYMENT_LABEL[order.payment.method] ?? order.payment.method,
        orderUrl: `${origin}/order-confirmation/${order.orderNumber}?token=${token}`,
      })
    );
  }

  return (
    <div className="container-x max-w-3xl py-12">
      <div className="text-center">
        <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-500" />
        <h1 className="mt-4 text-3xl font-extrabold">Thank you, {order.contact.name.split(" ")[0]}!</h1>
        <p className="mt-2 text-ink-700">Your order <strong>{order.orderNumber}</strong> has been received. Please keep this page&apos;s link for your records.</p>
        <p className="mt-1 text-sm text-ink-500">Placed {formatDateTime(order.createdAt)}</p>
        {waLink && (
          <div className="mt-6 rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-5">
            <p className="font-bold text-emerald-900">One last step: confirm your order on WhatsApp</p>
            <p className="mt-1 text-sm text-emerald-800">Your order details are ready in the message. Just press <strong>Send</strong> and our team will reply to confirm.</p>
            <WhatsAppConfirm link={waLink} />
          </div>
        )}
      </div>

      <div className="card mt-8 p-6">
        <h2 className="font-bold">What happens next?</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-ink-700">
          {waLink && <li>You send us your order on WhatsApp and we confirm it.</li>}
          <li>Our prepress team checks your files (or starts on your requested design).</li>
          <li>We email you a digital proof for approval.</li>
          <li>Once approved, production begins and we deliver to your address.</li>
        </ol>
        {order.payment.method === "bank_transfer" && settings.payment.bankDetails && (
          <div className="mt-4 rounded-xl bg-accent-50 p-4 text-sm">
            <p className="font-semibold">Bank transfer details — please use {order.orderNumber} as the reference</p>
            <pre className="mt-2 font-sans whitespace-pre-wrap text-ink-700">{settings.payment.bankDetails}</pre>
          </div>
        )}
      </div>

      <div className="card mt-6 p-6">
        <h2 className="font-bold">Order details</h2>
        <ul className="mt-3 divide-y">
          {order.items.map((i: { name: string; quantity: number; total: number; selectionLabels: Record<string, string>; design?: { name: string; url: string }; designRequested: boolean }, idx: number) => (
            <li key={idx} className="flex justify-between gap-4 py-3 text-sm">
              <div>
                <p className="font-semibold">{i.name} × {i.quantity.toLocaleString()}</p>
                <p className="text-xs text-ink-500">{Object.entries(i.selectionLabels ?? {}).map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>
                {i.design && <a href={i.design.url} target="_blank" rel="noopener" className="mt-1 inline-flex items-center gap-1 text-xs text-brand-600"><FileText className="h-3 w-3" />{i.design.name}</a>}
                {i.designRequested && <p className="mt-1 text-xs text-navy-700">Design requested</p>}
              </div>
              <p className="font-semibold">{money(i.total)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1.5 border-t pt-3 text-sm">
          <div className="flex justify-between"><dt className="text-ink-500">Subtotal</dt><dd>{money(order.subtotal)}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-500">Delivery ({order.shippingMethod})</dt><dd>{order.shipping === 0 ? "Free" : money(order.shipping)}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-500">{settings.tax.label}</dt><dd>{money(order.tax)}</dd></div>
          <div className="flex justify-between border-t pt-2 text-base font-bold"><dt>Total</dt><dd>{money(order.total)}</dd></div>
        </dl>
        <div className="mt-5 grid gap-4 border-t pt-4 text-sm sm:grid-cols-2">
          <div>
            <p className="font-semibold">Delivery address</p>
            <p className="text-ink-700">{[order.shippingAddress.line1, order.shippingAddress.line2, order.shippingAddress.city, order.shippingAddress.emirate, order.shippingAddress.country].filter(Boolean).join(", ")}</p>
          </div>
          <div>
            <p className="font-semibold">Payment</p>
            <p className="text-ink-700">{PAYMENT_LABEL[order.payment.method]} — {order.payment.status}</p>
          </div>
        </div>
      </div>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/products" className="btn-primary">Continue shopping</Link>
        <Link href="/contact" className="btn-outline">Contact us</Link>
      </div>
    </div>
  );
}
