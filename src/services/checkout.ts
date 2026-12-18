import "server-only";
import crypto from "crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { HttpError } from "@/lib/api";
import { db } from "@/lib/db";
import { customers, orders, products, uploadedFiles, type Address } from "@/db/schema";
import { calculatePrice, calculateCartTotals, roundMoney } from "@/lib/pricing";
import { fileUrl } from "@/lib/uploads";
import { getSettings, availablePaymentMethods } from "./settings";
import { getPaymentProvider } from "./payments";
import type { CheckoutInput } from "@/lib/validation";

type Line = CheckoutInput["items"][number];

/** Digits only, so "+968 9000 0000" and "96890000000" are the same phone. */
export const phoneKeyOf = (phone: string | undefined | null) => (phone ?? "").replace(/\D/g, "");

export interface PricedLine {
  productId: string;
  name: string;
  slug: string;
  image: string;
  quantity: number;
  selections: Record<string, string>;
  selectionLabels: Record<string, string>;
  designFileId: string | null;
  designRequested: boolean;
  notes: string;
  unitPrice: number;
  flatFees: number;
  total: number;
  minQuantity: number;
  errors: string[];
}

/**
 * Authoritative server-side pricing. Never trusts prices sent by the browser:
 * products, options and quantities are re-validated against the database.
 */
export async function priceLines(lines: Line[]): Promise<PricedLine[]> {
  const ids = [...new Set(lines.map((l) => l.productId))];
  const rows = ids.length
    ? await db
        .select({
          id: products.id,
          name: products.name,
          slug: products.slug,
          images: products.images,
          isActive: products.isActive,
          inStock: products.inStock,
          allowUpload: products.allowUpload,
          allowDesignRequest: products.allowDesignRequest,
          options: products.options,
          pricing: products.pricing,
        })
        .from(products)
        .where(inArray(products.id, ids))
    : [];
  const byId = new Map(rows.map((p) => [p.id, p]));

  const designIds = lines.map((l) => l.designFileId).filter(Boolean) as string[];
  const designs = designIds.length
    ? await db
        .select({ id: uploadedFiles.id })
        .from(uploadedFiles)
        .where(and(inArray(uploadedFiles.id, designIds), eq(uploadedFiles.kind, "design")))
    : [];
  const validDesigns = new Set(designs.map((d) => d.id));

  return lines.map((line) => {
    const p = byId.get(line.productId);
    const errors: string[] = [];
    if (!p || !p.isActive) {
      return {
        ...emptyLine(line),
        errors: ["This product is no longer available."],
      };
    }
    if (!p.inStock) errors.push("This product is currently out of stock.");

    // Validate selections strictly against the product's configured options.
    const selections: Record<string, string> = {};
    const selectionLabels: Record<string, string> = {};
    for (const group of p.options) {
      const value = line.selections[group.key];
      const choice = group.choices.find((c) => c.value === value);
      if (!choice) {
        if (group.required) errors.push(`Please select ${group.name}.`);
        continue;
      }
      selections[group.key] = choice.value;
      selectionLabels[group.name] = choice.label;
    }
    if (line.quantity < (p.pricing.minQuantity || 1)) {
      errors.push(`Minimum order quantity is ${p.pricing.minQuantity}.`);
    }
    const designFileId =
      line.designFileId && validDesigns.has(line.designFileId) && p.allowUpload ? line.designFileId : null;
    const designRequested = !!line.designRequested && p.allowDesignRequest && !designFileId;

    const price = calculatePrice({
      pricing: p.pricing,
      options: p.options,
      selections,
      quantity: line.quantity,
      designRequested,
    });

    return {
      productId: p.id,
      name: p.name,
      slug: p.slug,
      image: p.images[0] ?? "",
      quantity: price.quantity,
      selections,
      selectionLabels,
      designFileId,
      designRequested,
      notes: line.notes ?? "",
      unitPrice: price.unitPrice,
      flatFees: price.flatFees,
      total: price.total,
      minQuantity: p.pricing.minQuantity,
      errors,
    };
  });
}

function emptyLine(line: Line): PricedLine {
  return {
    productId: line.productId,
    name: "",
    slug: "",
    image: "",
    quantity: line.quantity,
    selections: {},
    selectionLabels: {},
    designFileId: null,
    designRequested: false,
    notes: "",
    unitPrice: 0,
    flatFees: 0,
    total: 0,
    minQuantity: 1,
    errors: [],
  };
}

export async function quoteCart(lines: Line[], shippingMethod: "standard" | "express" = "standard") {
  const [priced, settings] = await Promise.all([priceLines(lines), getSettings()]);
  const subtotal = roundMoney(priced.reduce((s, l) => s + (l.errors.length ? 0 : l.total), 0));
  const validCount = priced.filter((l) => !l.errors.length).length;
  const totals = calculateCartTotals(subtotal, settings, shippingMethod, validCount);
  return { lines: priced, totals, currency: settings.currency };
}

function generateOrderNumber() {
  const d = new Date();
  const ymd = `${d.getFullYear().toString().slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `PH-${ymd}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function placeOrder(input: CheckoutInput) {
  const settings = await getSettings();
  const methods = availablePaymentMethods(settings).map((m) => m.id);
  if (!methods.includes(input.paymentMethod)) throw new HttpError(400, "Selected payment method is not available.");

  const { lines, totals } = await quoteCart(input.items, input.shippingMethod);
  const problems = lines.flatMap((l, i) => l.errors.map((e) => `Item ${i + 1}: ${e}`));
  if (problems.length) throw new HttpError(422, "Some items in your cart need attention.", problems);

  const email = input.contact.email.toLowerCase();
  const phoneKey = phoneKeyOf(input.contact.phone);
  const address: Address = input.address;

  const order = await db.transaction(async (tx) => {
    const [customer] = await tx
      .insert(customers)
      .values({
        name: input.contact.name,
        email,
        phone: input.contact.phone,
        phoneKey,
        company: input.contact.company ?? "",
        orderCount: 1,
        lastOrderAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [customers.email, customers.phoneKey],
        set: {
          name: input.contact.name,
          phone: input.contact.phone,
          company: input.contact.company ?? "",
          orderCount: sql`${customers.orderCount} + 1`,
          lastOrderAt: new Date(),
          updatedAt: new Date(),
        },
      })
      .returning({ id: customers.id, addresses: customers.addresses });

    // Remember the address (avoid duplicates)
    const addrKey = `${address.line1}|${address.city}`.toLowerCase();
    const hasAddr = customer.addresses.some((a) => `${a.line1}|${a.city}`.toLowerCase() === addrKey);
    if (!hasAddr) {
      await tx
        .update(customers)
        .set({ addresses: [...customer.addresses, address] })
        .where(eq(customers.id, customer.id));
    }

    const [created] = await tx
      .insert(orders)
      .values({
        orderNumber: generateOrderNumber(),
        customer: customer.id,
        contact: { ...input.contact, email },
        shippingAddress: address,
        items: lines.map((l) => ({
          product: l.productId,
          name: l.name,
          slug: l.slug,
          image: l.image,
          quantity: l.quantity,
          selections: l.selections,
          selectionLabels: l.selectionLabels,
          design: l.designFileId,
          designRequested: l.designRequested,
          notes: l.notes,
          unitPrice: l.unitPrice,
          flatFees: l.flatFees,
          total: l.total,
        })),
        shippingMethod: input.shippingMethod,
        subtotal: totals.subtotal,
        shipping: totals.shipping,
        tax: totals.tax,
        total: totals.total,
        currency: settings.currency,
        notes: input.notes ?? "",
        payment: { method: input.paymentMethod, status: "pending" },
        confirmationToken: crypto.randomBytes(16).toString("hex"),
      })
      .returning();

    // Link uploaded designs to the order and customer for the Design Management screen.
    const designIds = lines.map((l) => l.designFileId).filter((x): x is string => !!x);
    if (designIds.length) {
      await tx
        .update(uploadedFiles)
        .set({ order: created.id, orderNumber: created.orderNumber, customerName: input.contact.name, customerEmail: email })
        .where(inArray(uploadedFiles.id, designIds));
    }
    return created;
  });

  const payment = await getPaymentProvider(input.paymentMethod).initiate(order);
  if (payment.reference) {
    await db
      .update(orders)
      .set({ payment: { ...order.payment, reference: payment.reference } })
      .where(eq(orders.id, order.id));
  }

  return {
    orderNumber: order.orderNumber,
    token: order.confirmationToken,
    redirectUrl: payment.redirectUrl ?? null,
  };
}

export async function getOrderForConfirmation(orderNumber: string, token: string) {
  if (!/^[a-f0-9]{32}$/.test(token)) return null;
  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.orderNumber, orderNumber), eq(orders.confirmationToken, token)))
    .limit(1);
  if (!order) return null;
  const designIds = order.items.map((i) => i.design).filter((x): x is string => !!x);
  const files = designIds.length
    ? await db
        .select({ id: uploadedFiles.id, originalName: uploadedFiles.originalName, storedName: uploadedFiles.storedName })
        .from(uploadedFiles)
        .where(inArray(uploadedFiles.id, designIds))
    : [];
  const byId = new Map(files.map((f) => [f.id, f]));
  const { id, ...rest } = order;
  const json = JSON.parse(JSON.stringify({ _id: id, ...rest }));
  for (const item of json.items) {
    const f = item.design ? byId.get(item.design) : undefined;
    item.design = f ? { name: f.originalName, url: fileUrl(f.storedName) } : null;
  }
  return json;
}
