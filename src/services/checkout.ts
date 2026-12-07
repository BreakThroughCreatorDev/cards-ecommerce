import "server-only";
import crypto from "crypto";
import mongoose from "mongoose";
import { HttpError } from "@/lib/api";
import { calculatePrice, calculateCartTotals, roundMoney } from "@/lib/pricing";
import { Customer, Order, Product, UploadedFile } from "@/models";
import { phoneKeyOf } from "@/models/Commerce";
import { fileUrl } from "@/lib/uploads";
import { getSettings, availablePaymentMethods } from "./settings";
import { getPaymentProvider } from "./payments";
import type { CheckoutInput } from "@/lib/validation";
import type { OptionGroup, ProductPricing } from "@/types";

type Line = CheckoutInput["items"][number];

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
  const products = await Product.find({ _id: { $in: ids } }).lean<
    { _id: mongoose.Types.ObjectId; name: string; slug: string; images: string[]; isActive: boolean; inStock: boolean; allowUpload: boolean; allowDesignRequest: boolean; options: OptionGroup[]; pricing: ProductPricing }[]
  >();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const designIds = lines.map((l) => l.designFileId).filter(Boolean) as string[];
  const designs = designIds.length
    ? await UploadedFile.find({ _id: { $in: designIds }, kind: "design" }).select("_id").lean()
    : [];
  const validDesigns = new Set(designs.map((d) => String(d._id)));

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
      productId: String(p._id),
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
  const customer = await Customer.findOneAndUpdate(
    { email, phoneKey },
    {
      $set: { name: input.contact.name, phone: input.contact.phone, company: input.contact.company },
      $setOnInsert: { email, phoneKey },
      $inc: { orderCount: 1 },
      $currentDate: { lastOrderAt: true },
    },
    { upsert: true, new: true }
  );
  // Remember the address (avoid duplicates)
  const addrKey = `${input.address.line1}|${input.address.city}`.toLowerCase();
  const hasAddr = (customer.addresses || []).some(
    (a: { line1: string; city: string }) => `${a.line1}|${a.city}`.toLowerCase() === addrKey
  );
  if (!hasAddr) {
    customer.addresses.push(input.address);
    await customer.save();
  }

  const order = await Order.create({
    orderNumber: generateOrderNumber(),
    customer: customer._id,
    contact: { ...input.contact, email },
    shippingAddress: input.address,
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
    notes: input.notes,
    payment: { method: input.paymentMethod, status: "pending" },
    confirmationToken: crypto.randomBytes(16).toString("hex"),
  });

  // Link uploaded designs to the order and customer for the Design Management screen.
  const designIds = lines.map((l) => l.designFileId).filter(Boolean);
  if (designIds.length) {
    await UploadedFile.updateMany(
      { _id: { $in: designIds } },
      {
        $set: {
          order: order._id,
          orderNumber: order.orderNumber,
          customerName: input.contact.name,
          customerEmail: email,
        },
      }
    );
  }

  const payment = await getPaymentProvider(input.paymentMethod).initiate(order);
  if (payment.reference) {
    order.payment.reference = payment.reference;
    await order.save();
  }

  return {
    orderNumber: order.orderNumber as string,
    token: order.confirmationToken as string,
    redirectUrl: payment.redirectUrl ?? null,
  };
}

export async function getOrderForConfirmation(orderNumber: string, token: string) {
  if (!/^[a-f0-9]{32}$/.test(token)) return null;
  const order = await Order.findOne({ orderNumber, confirmationToken: token })
    .populate("items.design", "originalName storedName")
    .lean<Record<string, unknown>>();
  if (!order) return null;
  const json = JSON.parse(JSON.stringify(order));
  for (const item of json.items) {
    if (item.design) item.design = { name: item.design.originalName, url: fileUrl(item.design.storedName) };
  }
  return json;
}
