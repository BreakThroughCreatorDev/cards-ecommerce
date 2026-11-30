// Run with: npm test
import assert from "node:assert/strict";
import { calculatePrice, calculateCartTotals, startingPrice } from "../src/lib/pricing";
import type { OptionGroup, ProductPricing } from "../src/types";

const pricing: ProductPricing = {
  basePrice: 0.25,
  minQuantity: 100,
  quantityStep: 1,
  quantityPresets: [100, 500],
  quantityTiers: [{ minQty: 500, discountPercent: 10 }],
  setupFee: 0,
  designFee: 75,
  discountPercent: 0,
};
const options: OptionGroup[] = [
  { key: "finish", name: "Finish", type: "radio", required: true, choices: [
    { label: "Matte", value: "matte", priceModifier: 0, modifierType: "percent" },
    { label: "UV", value: "uv", priceModifier: 20, modifierType: "percent" },
  ] },
  { key: "box", name: "Box", type: "radio", required: true, choices: [
    { label: "None", value: "none", priceModifier: 0, modifierType: "flat" },
    { label: "Gift box", value: "gift", priceModifier: 20, modifierType: "flat" },
  ] },
  { key: "size", name: "Size", type: "radio", required: true, choices: [
    { label: "S", value: "s", priceModifier: 0, modifierType: "per_unit" },
    { label: "L", value: "l", priceModifier: 0.05, modifierType: "per_unit" },
  ] },
];

// Fractional unit prices must not be rounded before multiplying by quantity.
let p = calculatePrice({ pricing, options, selections: { finish: "matte", box: "none", size: "s" }, quantity: 500 });
assert.equal(p.total, 112.5);
assert.equal(p.unitPrice, 0.225);
assert.equal(p.tierDiscountPercent, 10);

// Percent, per-unit and flat modifiers combine: (0.25 + 0.05) * 1.2 * 0.9 * 500 + 20
p = calculatePrice({ pricing, options, selections: { finish: "uv", box: "gift", size: "l" }, quantity: 500 });
assert.equal(p.total, 182);

// Design request fee is added once; below-minimum is flagged.
p = calculatePrice({ pricing, options, selections: { finish: "matte", box: "none", size: "s" }, quantity: 50, designRequested: true });
assert.equal(p.total, 87.5);
assert.equal(p.belowMinimum, true);

// Starting price uses the minimum quantity and cheapest choices.
assert.equal(startingPrice(pricing, options), 25);

// Cart totals: free shipping threshold and exclusive VAT.
const settings = { shipping: { standardCharge: 25, expressCharge: 45, freeThreshold: 199, standardDays: "", expressDays: "" }, tax: { label: "VAT", rate: 5, inclusive: false } };
assert.deepEqual(calculateCartTotals(100, settings), { subtotal: 100, shipping: 25, tax: 6.25, total: 131.25, freeShippingRemaining: 99 });
assert.equal(calculateCartTotals(250, settings).shipping, 0);
assert.equal(calculateCartTotals(250, settings, "express").shipping, 45);
assert.equal(calculateCartTotals(0, settings, "standard", 0).shipping, 0);

console.log("pricing tests passed ✔");
