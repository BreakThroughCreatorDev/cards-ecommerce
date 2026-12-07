import "server-only";
import { THREE_DECIMAL_CURRENCIES } from "@/utils/format";

/**
 * Payment integration structure.
 * Each method implements `PaymentProvider`. Offline methods (COD, bank transfer) simply
 * leave the order "pending". The card provider creates a hosted Stripe Checkout session
 * when STRIPE_SECRET_KEY is configured; a webhook to mark orders paid belongs to the
 * future order-management phase.
 */
export interface PaymentInitResult {
  status: "pending" | "requires_redirect";
  redirectUrl?: string;
  reference?: string;
}

interface OrderLike {
  orderNumber: string;
  confirmationToken: string;
  total: number;
  currency: string;
  contact: { email: string };
}

export interface PaymentProvider {
  id: "cod" | "bank_transfer" | "card";
  initiate(order: OrderLike): Promise<PaymentInitResult>;
}

const offline = (id: PaymentProvider["id"]): PaymentProvider => ({
  id,
  async initiate() {
    return { status: "pending" };
  },
});

const stripeCard: PaymentProvider = {
  id: "card",
  async initiate(order) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error("Card payments are not configured");
    const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const confirmUrl = `${base}/order-confirmation/${order.orderNumber}?token=${order.confirmationToken}`;
    const body = new URLSearchParams({
      mode: "payment",
      success_url: `${confirmUrl}&paid=1&wa=1`,
      cancel_url: `${base}/checkout`,
      customer_email: order.contact.email,
      client_reference_id: order.orderNumber,
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": order.currency.toLowerCase(),
      // Smallest currency unit. Stripe counts 3-decimal currencies (OMR, KWD...) in 1/1000s,
      // rounded to a multiple of 10.
      "line_items[0][price_data][unit_amount]": THREE_DECIMAL_CURRENCIES.has(order.currency.toUpperCase())
        ? String(Math.round(order.total * 100) * 10)
        : String(Math.round(order.total * 100)),
      "line_items[0][price_data][product_data][name]": `Order ${order.orderNumber}`,
    });
    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error?.message || "Payment provider error");
    return { status: "requires_redirect", redirectUrl: json.url, reference: json.id };
  },
};

const providers: Record<PaymentProvider["id"], PaymentProvider> = {
  cod: offline("cod"),
  bank_transfer: offline("bank_transfer"),
  card: stripeCard,
};

export function getPaymentProvider(id: PaymentProvider["id"]) {
  return providers[id];
}
