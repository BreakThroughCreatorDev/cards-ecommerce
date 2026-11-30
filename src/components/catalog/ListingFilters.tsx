"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";

const SORTS = [
  { value: "popular", label: "Most popular" },
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "name", label: "Name A–Z" },
];

/** Drives listing filters through the URL so results are shareable and server-rendered. */
function useQueryUpdater() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return {
    params,
    set(patch: Record<string, string | null>) {
      const next = new URLSearchParams(params.toString());
      Object.entries(patch).forEach(([k, v]) => (v === null || v === "" ? next.delete(k) : next.set(k, v)));
      next.delete("page");
      router.push(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
    },
  };
}

export function SortSelect() {
  const { params, set } = useQueryUpdater();
  return (
    <label className="flex items-center gap-2 text-sm text-ink-500">
      Sort by
      <select
        className="rounded-lg border border-ink-300 bg-white px-3 py-2 text-sm text-ink-900"
        value={params.get("sort") ?? "popular"}
        onChange={(e) => set({ sort: e.target.value === "popular" ? null : e.target.value })}
      >
        {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
      </select>
    </label>
  );
}

export function FilterPanel({ currency, showSearch = false }: { currency: string; showSearch?: boolean }) {
  const { params, set } = useQueryUpdater();
  const [min, setMin] = useState(params.get("min") ?? "");
  const [max, setMax] = useState(params.get("max") ?? "");
  const [q, setQ] = useState(params.get("q") ?? "");
  const [open, setOpen] = useState(false);
  const active = ["q", "min", "max", "featured", "instock"].filter((k) => params.get(k));

  const panel = (
    <div className="space-y-6">
      {showSearch && (
        <form onSubmit={(e) => { e.preventDefault(); set({ q }); }}>
          <p className="mb-2 text-sm font-semibold">Search</p>
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Keyword…" />
        </form>
      )}
      <form onSubmit={(e) => { e.preventDefault(); set({ min, max }); setOpen(false); }}>
        <p className="mb-2 text-sm font-semibold">Starting price ({currency})</p>
        <div className="flex items-center gap-2">
          <input className="input" inputMode="decimal" placeholder="Min" value={min} onChange={(e) => setMin(e.target.value.replace(/[^\d.]/g, ""))} aria-label="Minimum price" />
          <span className="text-ink-500">–</span>
          <input className="input" inputMode="decimal" placeholder="Max" value={max} onChange={(e) => setMax(e.target.value.replace(/[^\d.]/g, ""))} aria-label="Maximum price" />
        </div>
        <button className="btn-outline mt-2 w-full !py-2">Apply</button>
      </form>
      <div className="space-y-2.5">
        <p className="text-sm font-semibold">Availability</p>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-navy-700" checked={params.get("featured") === "1"} onChange={(e) => set({ featured: e.target.checked ? "1" : null })} />
          Featured only
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-navy-700" checked={params.get("instock") === "1"} onChange={(e) => set({ instock: e.target.checked ? "1" : null })} />
          In stock
        </label>
      </div>
      {active.length > 0 && (
        <button
          onClick={() => { setMin(""); setMax(""); setQ(""); set({ q: null, min: null, max: null, featured: null, instock: null }); }}
          className="text-sm font-semibold text-brand-600 hover:underline"
        >
          Clear all filters
        </button>
      )}
    </div>
  );

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-outline !py-2 lg:hidden">
        <SlidersHorizontal className="h-4 w-4" /> Filters {active.length > 0 && `(${active.length})`}
      </button>
      <div className="hidden lg:block">{panel}</div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-2xl bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-lg font-bold">Filters</p>
              <button onClick={() => setOpen(false)} aria-label="Close filters"><X className="h-5 w-5" /></button>
            </div>
            {panel}
          </div>
        </div>
      )}
    </>
  );
}
