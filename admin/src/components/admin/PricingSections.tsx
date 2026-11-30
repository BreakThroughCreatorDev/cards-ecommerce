"use client";
// Form sections shared by the Product editor and the Pricing manager (both use FormProvider).
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { calculatePrice, defaultSelections } from "@/lib/pricing";
import { formatPrice } from "@/utils/format";
import type { OptionGroup, ProductPricing } from "@/types";

type Form = { pricing: ProductPricing; options: OptionGroup[] };

const NumberInput = ({ name, label, step = "0.01", suffix }: { name: string; label: string; step?: string; suffix?: string }) => {
  const { register, formState: { errors } } = useFormContext();
  const err = name.split(".").reduce<unknown>((e, k) => (e as Record<string, unknown>)?.[k], errors) as { message?: string } | undefined;
  return (
    <div>
      <label className="admin-label">{label}</label>
      <div className="relative">
        <input type="number" step={step} className="admin-input pr-10" {...register(name, { valueAsNumber: true })} />
        {suffix && <span className="pointer-events-none absolute top-2 right-3 text-xs text-gray-400">{suffix}</span>}
      </div>
      {err?.message && <p className="field-error">{err.message}</p>}
    </div>
  );
};

export function PricingSection({ currency }: { currency: string }) {
  const { control } = useFormContext<Form>();
  const tiers = useFieldArray({ control, name: "pricing.quantityTiers" });
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <NumberInput name="pricing.basePrice" label={`Base price / piece (${currency})`} />
        <NumberInput name="pricing.minQuantity" label="Minimum quantity" step="1" />
        <NumberInput name="pricing.quantityStep" label="Quantity step" step="1" />
        <NumberInput name="pricing.setupFee" label={`Setup fee (${currency}, once)`} />
        <NumberInput name="pricing.designFee" label={`Design request fee (${currency})`} />
        <NumberInput name="pricing.discountPercent" label="Sale discount" suffix="%" />
      </div>
      <div>
        <label className="admin-label">Quantity presets (shown as quick-pick buttons)</label>
        <Controller
          control={control}
          name="pricing.quantityPresets"
          render={({ field }) => (
            <input
              className="admin-input"
              defaultValue={(field.value ?? []).join(", ")}
              placeholder="100, 250, 500, 1000"
              onBlur={(e) => field.onChange(e.target.value.split(/[,\s]+/).map(Number).filter((n) => Number.isInteger(n) && n > 0).sort((a, b) => a - b))}
            />
          )}
        />
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="admin-label !mb-0">Quantity-based discounts</p>
          <button type="button" onClick={() => tiers.append({ minQty: 100, discountPercent: 5 })} className="text-xs font-semibold text-navy-700 hover:underline">+ Add tier</button>
        </div>
        {tiers.fields.length === 0 && <p className="text-sm text-gray-500">No volume discounts.</p>}
        <div className="space-y-2">
          {tiers.fields.map((f, i) => (
            <div key={f.id} className="flex items-end gap-3">
              <div className="flex-1"><NumberInput name={`pricing.quantityTiers.${i}.minQty`} label="From quantity" step="1" /></div>
              <div className="flex-1"><NumberInput name={`pricing.quantityTiers.${i}.discountPercent`} label="Discount" suffix="%" /></div>
              <button type="button" onClick={() => tiers.remove(i)} className="mb-1 rounded p-2 text-red-600 hover:bg-red-50" aria-label="Remove tier"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const PRESETS: Record<string, OptionGroup> = {
  Size: { key: "size", name: "Size", type: "select", required: true, choices: [{ label: "Standard", value: "standard", priceModifier: 0, modifierType: "percent" }] },
  Material: { key: "material", name: "Material", type: "select", required: true, choices: [{ label: "Standard", value: "standard", priceModifier: 0, modifierType: "percent" }, { label: "Premium", value: "premium", priceModifier: 20, modifierType: "percent" }] },
  Finish: { key: "finish", name: "Finish", type: "radio", required: true, choices: [{ label: "Matte", value: "matte", priceModifier: 0, modifierType: "percent" }, { label: "Gloss", value: "gloss", priceModifier: 0, modifierType: "percent" }, { label: "UV Spot", value: "uv-spot", priceModifier: 15, modifierType: "percent" }] },
  Color: { key: "color", name: "Color", type: "color", required: true, choices: [{ label: "White", value: "white", priceModifier: 0, modifierType: "percent", swatch: "#ffffff" }, { label: "Black", value: "black", priceModifier: 5, modifierType: "percent", swatch: "#111827" }] },
  "Print type": { key: "printType", name: "Print Type", type: "radio", required: true, choices: [{ label: "DTF Print", value: "dtf-print", priceModifier: 0, modifierType: "percent" }, { label: "Screen Print", value: "screen-print", priceModifier: -10, modifierType: "percent" }, { label: "Embroidery", value: "embroidery", priceModifier: 40, modifierType: "percent" }] },
};

function ChoicesEditor({ index }: { index: number }) {
  const { control, register, watch } = useFormContext<Form>();
  const choices = useFieldArray({ control, name: `options.${index}.choices` });
  const type = watch(`options.${index}.type`);
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead><tr className="text-left text-xs text-gray-500"><th className="pb-1 font-medium">Label</th><th className="pb-1 font-medium">Value (key)</th><th className="pb-1 font-medium">Price change</th><th className="pb-1 font-medium">Type</th>{type === "color" && <th className="pb-1 font-medium">Swatch</th>}<th /></tr></thead>
        <tbody>
          {choices.fields.map((f, ci) => (
            <tr key={f.id}>
              <td className="py-1 pr-2"><input className="admin-input" {...register(`options.${index}.choices.${ci}.label`)} /></td>
              <td className="py-1 pr-2"><input className="admin-input" {...register(`options.${index}.choices.${ci}.value`)} /></td>
              <td className="py-1 pr-2"><input type="number" step="0.01" className="admin-input w-24" {...register(`options.${index}.choices.${ci}.priceModifier`, { valueAsNumber: true })} /></td>
              <td className="py-1 pr-2">
                <select className="admin-input" {...register(`options.${index}.choices.${ci}.modifierType`)}>
                  <option value="percent">% of unit price</option>
                  <option value="per_unit">+ per piece</option>
                  <option value="flat">+ flat (once)</option>
                </select>
              </td>
              {type === "color" && <td className="py-1 pr-2"><input type="color" className="h-9 w-12 rounded border" {...register(`options.${index}.choices.${ci}.swatch`)} /></td>}
              <td className="py-1"><button type="button" onClick={() => choices.remove(ci)} className="rounded p-1.5 text-red-600 hover:bg-red-50" aria-label="Remove choice"><Trash2 className="h-4 w-4" /></button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" onClick={() => choices.append({ label: "", value: "", priceModifier: 0, modifierType: "percent", swatch: "" })} className="mt-1 text-xs font-semibold text-navy-700 hover:underline">+ Add choice</button>
    </div>
  );
}

export function OptionsSection() {
  const { control, register, formState: { errors } } = useFormContext<Form>();
  const groups = useFieldArray({ control, name: "options" });
  const optErr = (errors.options as { message?: string; root?: { message?: string } } | undefined);
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">
        Options customers choose on the product page (size, material, finish, colour, print type…). Each choice can change the price by a
        percentage of the unit price, a fixed amount per piece, or a one-off flat fee.
      </p>
      {groups.fields.map((g, i) => (
        <div key={g.id} className="rounded-lg border p-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_140px_auto_auto]">
            <div><label className="admin-label">Option name</label><input className="admin-input" {...register(`options.${i}.name`)} /></div>
            <div><label className="admin-label">Key</label><input className="admin-input" {...register(`options.${i}.key`)} /></div>
            <div>
              <label className="admin-label">Display</label>
              <select className="admin-input" {...register(`options.${i}.type`)}><option value="radio">Buttons</option><option value="select">Dropdown</option><option value="color">Colour swatches</option></select>
            </div>
            <div className="flex items-end gap-1">
              <button type="button" disabled={i === 0} onClick={() => groups.move(i, i - 1)} className="rounded p-2 hover:bg-gray-100 disabled:opacity-30" aria-label="Move up"><ChevronUp className="h-4 w-4" /></button>
              <button type="button" disabled={i === groups.fields.length - 1} onClick={() => groups.move(i, i + 1)} className="rounded p-2 hover:bg-gray-100 disabled:opacity-30" aria-label="Move down"><ChevronDown className="h-4 w-4" /></button>
            </div>
            <div className="flex items-end"><button type="button" onClick={() => groups.remove(i)} className="rounded p-2 text-red-600 hover:bg-red-50" aria-label="Remove option"><Trash2 className="h-4 w-4" /></button></div>
          </div>
          <ChoicesEditor index={i} />
        </div>
      ))}
      {(optErr?.message || optErr?.root?.message) && <p className="field-error">{optErr.message || optErr.root?.message}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-gray-500">Add:</span>
        {Object.entries(PRESETS).map(([label, preset]) => (
          <button key={label} type="button" onClick={() => groups.append(structuredClone(preset))} className="rounded-md border px-2.5 py-1 text-xs font-medium hover:border-navy-600 hover:text-navy-700">
            <Plus className="mr-0.5 inline h-3 w-3" />{label}
          </button>
        ))}
        <button type="button" onClick={() => groups.append({ key: `option${groups.fields.length + 1}`, name: "New option", type: "radio", required: true, choices: [{ label: "Choice", value: "choice", priceModifier: 0, modifierType: "percent" }] })} className="rounded-md border border-dashed px-2.5 py-1 text-xs font-medium hover:border-navy-600">
          <Plus className="mr-0.5 inline h-3 w-3" />Custom
        </button>
      </div>
    </div>
  );
}

/** Live preview of what the storefront calculator will show at each preset quantity. */
export function PricePreview({ currency }: { currency: string }) {
  const { control } = useFormContext<Form>();
  const pricing = useWatch({ control, name: "pricing" });
  const options = useWatch({ control, name: "options" }) ?? [];
  if (!pricing) return null;
  const safe = { ...pricing, quantityTiers: (pricing.quantityTiers ?? []).filter((t) => Number.isFinite(t.minQty)) };
  const qtys = (pricing.quantityPresets?.length ? pricing.quantityPresets : [pricing.minQuantity || 1]).slice(0, 6);
  const sel = defaultSelections(options.filter((o) => o.choices?.length));
  return (
    <div className="rounded-lg bg-gray-50 p-4">
      <p className="admin-label">Price preview (default options)</p>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {qtys.map((q) => {
          const p = calculatePrice({ pricing: safe, options, selections: sel, quantity: q });
          return (
            <div key={q} className="rounded-md bg-white p-2 text-center shadow-sm">
              <p className="text-xs text-gray-500">{q.toLocaleString()} pcs</p>
              <p className="font-bold">{formatPrice(p.total, currency)}</p>
              <p className="text-[11px] text-gray-400">{formatPrice(p.unitPrice, currency)}/pc</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
