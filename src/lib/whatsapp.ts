// Builds "click to chat" WhatsApp links (https://wa.me/<number>?text=...) for order confirmations.

/** Digits only, as wa.me expects (country code, no +, spaces or leading zeros). */
export function whatsappNumber(raw: string | undefined | null) {
  return (raw ?? "").replace(/\D/g, "").replace(/^0+/, "");
}

export function whatsappLink(number: string, text: string) {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

export type WhatsAppOrder = {
  orderNumber: string;
  items: {
    name: string;
    quantity: number;
    total: number;
    selectionLabels?: Record<string, string>;
    design?: { name: string; url: string } | null;
    designRequested?: boolean;
    notes?: string;
  }[];
  subtotal: number;
  shipping: number;
  shippingMethod: string;
  tax: number;
  total: number;
  contact: { name: string; phone: string; email: string; company?: string };
  shippingAddress: { line1: string; line2?: string; city: string; emirate?: string; country: string };
  notes?: string;
};

/** The message a customer sends to confirm an order they placed on the website. */
export function orderConfirmationMessage(
  o: WhatsAppOrder,
  opts: { siteName: string; money: (n: number) => string; taxLabel: string; paymentLabel: string; orderUrl: string }
) {
  const { money } = opts;
  const lines = [`Hi ${opts.siteName || "there"}, I'd like to confirm my order *${o.orderNumber}*`, ""];
  o.items.forEach((i, n) => {
    lines.push(`*${n + 1}. ${i.name}* × ${i.quantity.toLocaleString()} = ${money(i.total)}`);
    for (const [k, v] of Object.entries(i.selectionLabels ?? {})) lines.push(`   ${k}: ${v}`);
    if (i.design) lines.push(`   Design: ${i.design.name}`, `   ${i.design.url}`);
    else lines.push(i.designRequested ? "   Design: please design it for me" : "   Design: I'll send it later");
    if (i.notes) lines.push(`   Notes: ${i.notes}`);
  });
  lines.push(
    "",
    `Subtotal: ${money(o.subtotal)}`,
    `Delivery (${o.shippingMethod}): ${o.shipping === 0 ? "Free" : money(o.shipping)}`,
    `${opts.taxLabel}: ${money(o.tax)}`,
    `*Total: ${money(o.total)}*`,
    `Payment: ${opts.paymentLabel}`,
    "",
    `Name: ${o.contact.name}${o.contact.company ? ` (${o.contact.company})` : ""}`,
    `Phone: ${o.contact.phone}`,
    `Email: ${o.contact.email}`,
    `Address: ${[o.shippingAddress.line1, o.shippingAddress.line2, o.shippingAddress.city, o.shippingAddress.emirate, o.shippingAddress.country].filter(Boolean).join(", ")}`
  );
  if (o.notes) lines.push(`Order notes: ${o.notes}`);
  lines.push("", `Order details: ${opts.orderUrl}`);
  return lines.join("\n");
}
