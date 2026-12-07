// Pricing engine shared by the browser (live calculator) and the server
// (authoritative re-calculation at checkout). Keep it pure and dependency-free.
import type {
  OptionGroup,
  PriceBreakdown,
  ProductPricing,
  SiteSettingsDTO,
} from "@/types";

/** Money is kept to 3 decimals (Omani rial: 1 OMR = 1000 baisa). */
export const roundMoney = (n: number) => Math.round((n + Number.EPSILON) * 1000) / 1000;
export const round4 = (n: number) => Math.round((n + Number.EPSILON) * 10000) / 10000;

export function tierDiscountFor(pricing: ProductPricing, quantity: number): number {
  const tiers = [...(pricing.quantityTiers || [])].sort((a, b) => a.minQty - b.minQty);
  let pct = 0;
  for (const t of tiers) if (quantity >= t.minQty) pct = t.discountPercent;
  return pct;
}

/** Fill in defaults for any required option the customer hasn't chosen yet. */
export function defaultSelections(options: OptionGroup[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const g of options) if (g.choices.length) out[g.key] = g.choices[0].value;
  return out;
}

export interface PriceInput {
  pricing: ProductPricing;
  options: OptionGroup[];
  selections: Record<string, string>;
  quantity: number;
  designRequested?: boolean;
}

export function calculatePrice({
  pricing,
  options,
  selections,
  quantity,
  designRequested = false,
}: PriceInput): PriceBreakdown {
  const qty = Math.max(0, Math.floor(quantity || 0));
  let perUnitAdd = 0;
  let percentAdd = 0;
  let flat = 0;

  for (const group of options) {
    const choice = group.choices.find((c) => c.value === selections[group.key]);
    if (!choice) continue;
    const mod = Number(choice.priceModifier) || 0;
    if (choice.modifierType === "per_unit") perUnitAdd += mod;
    else if (choice.modifierType === "percent") percentAdd += mod;
    else flat += mod;
  }

  const baseUnit = Number(pricing.basePrice) || 0;
  const unitBeforeDiscount = (baseUnit + perUnitAdd) * (1 + percentAdd / 100);
  const tierDiscountPercent = tierDiscountFor(pricing, qty);
  const saleDiscountPercent = Number(pricing.discountPercent) || 0;
  // Keep full precision for the line total: print items often cost fractions of a fils per
  // piece, so rounding the unit price first would distort totals at volume.
  const unitRaw = unitBeforeDiscount * (1 - tierDiscountPercent / 100) * (1 - saleDiscountPercent / 100);
  const flatFees = roundMoney(
    (Number(pricing.setupFee) || 0) + flat + (designRequested ? Number(pricing.designFee) || 0 : 0)
  );

  return {
    quantity: qty,
    baseUnit: round4(baseUnit),
    optionsUnit: round4(unitBeforeDiscount - baseUnit),
    unitBeforeDiscount: round4(unitBeforeDiscount),
    tierDiscountPercent,
    saleDiscountPercent,
    unitPrice: round4(unitRaw),
    flatFees,
    total: roundMoney(unitRaw * qty + flatFees),
    belowMinimum: qty < (pricing.minQuantity || 1),
  };
}

/** Lowest possible "from" price for listing cards (min qty, cheapest options). */
export function startingPrice(pricing: ProductPricing, options: OptionGroup[]): number {
  const selections: Record<string, string> = {};
  for (const g of options) {
    if (!g.choices.length) continue;
    const cheapest = [...g.choices].sort((a, b) => a.priceModifier - b.priceModifier)[0];
    selections[g.key] = cheapest.value;
  }
  const qty = pricing.minQuantity || 1;
  return calculatePrice({ pricing, options, selections, quantity: qty }).total;
}

export type ShippingMethod = "standard" | "express";

export interface CartTotals {
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  freeShippingRemaining: number;
}

export function calculateCartTotals(
  subtotalRaw: number,
  settings: Pick<SiteSettingsDTO, "shipping" | "tax">,
  method: ShippingMethod = "standard",
  itemCount = 1
): CartTotals {
  const subtotal = roundMoney(subtotalRaw);
  const { shipping: s, tax } = settings;
  let shipping = 0;
  if (itemCount > 0) {
    if (method === "express") shipping = s.expressCharge;
    else shipping = s.freeThreshold > 0 && subtotal >= s.freeThreshold ? 0 : s.standardCharge;
  }
  const taxable = subtotal + shipping;
  const rate = (tax.rate || 0) / 100;
  const taxAmount = tax.inclusive ? taxable - taxable / (1 + rate) : taxable * rate;
  const total = tax.inclusive ? taxable : taxable + taxAmount;
  return {
    subtotal,
    shipping: roundMoney(shipping),
    tax: roundMoney(taxAmount),
    total: roundMoney(total),
    freeShippingRemaining: roundMoney(Math.max(0, s.freeThreshold - subtotal)),
  };
}
