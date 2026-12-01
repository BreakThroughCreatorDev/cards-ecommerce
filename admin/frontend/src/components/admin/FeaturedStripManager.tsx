"use client";
/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Eye, Pencil, Plus } from "lucide-react";
import { FeaturedStrip } from "@/components/home/FeaturedStrip";
import { adminApi } from "@/lib/adminClient";
import { resolveTile } from "@/lib/featuredStrip";
import { formatPrice } from "@/utils/format";
import { Glyph } from "@/components/ui/Glyph";
import type { FeaturedItemDTO, FeaturedProductRef, FeaturedStripHeader } from "@/types";
import { ConfirmDelete, ImageField, Modal, Toggle, useToast } from "./ui";

const MAX_TILES = 5;
const BADGE_PRESETS = ["Bestseller", "New", "Hot", "Sale", "Limited"];

type Draft = Omit<FeaturedItemDTO, "_id"> & { _id?: string };
const EMPTY: Draft = { product: null, title: "", subtitle: "", image: "", badge: "", price: null, unitLabel: "", link: "", order: 0, isActive: true };

/** What the API accepts for a tile (no _id / timestamps). */
function body(d: Draft) {
  return {
    product: d.product || null,
    title: d.title,
    subtitle: d.subtitle,
    image: d.image,
    badge: d.badge,
    price: d.price,
    unitLabel: d.unitLabel,
    link: d.link,
    order: d.order,
    isActive: d.isActive,
  };
}

/**
 * Admin → Website Content → Featured strip. Edits the intro card and the product tiles shown
 * under the homepage hero, with a live preview that uses the real storefront component.
 */
export function FeaturedStripManager({
  header: initialHeader,
  items: initialItems,
  products,
  currency,
}: {
  header: FeaturedStripHeader;
  items: FeaturedItemDTO[];
  products: FeaturedProductRef[];
  currency: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [header, setHeader] = useState(initialHeader);
  const [savingHeader, setSavingHeader] = useState(false);
  const [items, setItems] = useState(initialItems);
  const [editing, setEditing] = useState<Draft | null>(null);
  const productById = useMemo(() => new Map(products.map((p) => [p._id, p])), [products]);

  const activeItems = items.filter((i) => i.isActive);
  const previewTiles = activeItems.slice(0, MAX_TILES).map((i) => resolveTile(i, i.product ? productById.get(i.product) : null));

  async function saveHeader() {
    setSavingHeader(true);
    try {
      await adminApi("/api/admin/featured-strip", "PUT", header);
      toast("success", "Intro card saved");
      router.refresh();
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setSavingHeader(false);
    }
  }

  async function persist(next: FeaturedItemDTO[], changed: FeaturedItemDTO[]) {
    const prev = items;
    setItems(next);
    try {
      await Promise.all(changed.map((it) => adminApi(`/api/admin/content/featured-items/${it._id}`, "PUT", body(it))));
      router.refresh();
    } catch (e) {
      setItems(prev);
      toast("error", (e as Error).message);
    }
  }

  function move(index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[index], next[j]] = [next[j], next[index]];
    const renumbered = next.map((it, i) => ({ ...it, order: i }));
    const oldOrder = new Map(items.map((it) => [it._id, it.order]));
    persist(renumbered, renumbered.filter((it) => oldOrder.get(it._id) !== it.order));
  }

  function setActive(id: string, isActive: boolean) {
    const next = items.map((it) => (it._id === id ? { ...it, isActive } : it));
    persist(next, next.filter((it) => it._id === id));
  }

  async function remove(id: string) {
    try {
      await adminApi(`/api/admin/content/featured-items/${id}`, "DELETE");
      setItems((x) => x.filter((it) => it._id !== id));
      toast("success", "Tile removed");
      router.refresh();
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      {/* Live preview */}
      <section className="admin-card">
        <div className="mb-3 flex items-center gap-2">
          <Eye className="h-4 w-4 text-gray-500" />
          <h2 className="font-semibold">Live preview</h2>
          <span className="text-xs text-gray-500">— exactly as it appears under the homepage banner</span>
        </div>
        {!header.enabled ? (
          <p className="rounded-lg bg-gray-50 p-6 text-center text-sm text-gray-500">The strip is hidden. Turn it on below to show it on the homepage.</p>
        ) : previewTiles.length === 0 ? (
          <p className="rounded-lg bg-gray-50 p-6 text-center text-sm text-gray-500">
            No active tiles yet — the homepage automatically shows your featured products until you add some.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[1000px]">
              <FeaturedStrip header={header} tiles={previewTiles} currency={currency} preview />
            </div>
          </div>
        )}
      </section>

      {/* Intro card */}
      <section className="admin-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Intro card</h2>
          <Toggle checked={header.enabled} onChange={(v) => setHeader({ ...header, enabled: v })} label="Show strip on homepage" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="admin-label">Title *</label>
            <input className="admin-input" value={header.title} maxLength={60} onChange={(e) => setHeader({ ...header, title: e.target.value })} />
          </div>
          <div>
            <label className="admin-label">Text</label>
            <input className="admin-input" value={header.subtitle} maxLength={160} onChange={(e) => setHeader({ ...header, subtitle: e.target.value })} />
          </div>
          <div>
            <label className="admin-label">Link label</label>
            <input className="admin-input" value={header.ctaLabel} maxLength={30} placeholder="View all" onChange={(e) => setHeader({ ...header, ctaLabel: e.target.value })} />
          </div>
          <div>
            <label className="admin-label">Link</label>
            <input className="admin-input" value={header.ctaLink} placeholder="/products?featured=1" onChange={(e) => setHeader({ ...header, ctaLink: e.target.value })} />
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button className="btn-navy !py-2" disabled={savingHeader} onClick={saveHeader}>{savingHeader ? "Saving…" : "Save intro card"}</button>
        </div>
      </section>

      {/* Tiles */}
      <section className="admin-card !p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
          <div>
            <h2 className="font-semibold">Product tiles</h2>
            <p className="text-xs text-gray-500">
              The first {MAX_TILES} active tiles are shown, in this order. {activeItems.length} active
              {activeItems.length > MAX_TILES && <span className="font-semibold text-amber-600"> — {activeItems.length - MAX_TILES} won&apos;t be shown</span>}.
            </p>
          </div>
          <button className="btn-navy !py-2" onClick={() => setEditing({ ...EMPTY, order: items.length })}>
            <Plus className="h-4 w-4" /> Add tile
          </button>
        </div>
        <ul className="divide-y">
          {items.length === 0 && <li className="p-6 text-sm text-gray-500">No tiles yet. Add one to take control of the strip.</li>}
          {items.map((it, i) => {
            const p = it.product ? productById.get(it.product) : null;
            const t = resolveTile(it, p);
            const hidden = !it.isActive || activeItems.indexOf(it) >= MAX_TILES;
            return (
              <li key={it._id} className={`flex items-center gap-4 p-4 ${hidden ? "opacity-60" : ""}`}>
                <div className="flex flex-col">
                  <button className="rounded p-0.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
                  <button className="rounded p-0.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
                </div>
                <div className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100 text-2xl">
                  {t.image ? <img src={t.image} alt="" className="h-full w-full object-cover" /> : <Glyph value={t.icon} className="h-6 w-6 text-navy-600" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {t.title}
                    {t.badge && <span className="ml-2 rounded bg-navy-900 px-1.5 py-0.5 align-middle text-[10px] font-bold text-white">{t.badge}</span>}
                  </p>
                  <p className="truncate text-sm text-gray-500">
                    {t.price !== null ? `${formatPrice(t.price, currency)}${t.unit ? ` / ${t.unit}` : ""}` : "Get a quote"} · {t.subtitle || "—"}
                  </p>
                  <p className="truncate text-xs text-gray-400">{p ? `Linked to ${p.name}` : it.product ? "Linked product is inactive or deleted — tile hidden" : `Links to ${t.href}`}</p>
                </div>
                <Toggle checked={it.isActive} onChange={(v) => setActive(it._id, v)} label={it.isActive ? "Active" : "Hidden"} />
                <button onClick={() => setEditing(it)} className="rounded-md p-1.5 text-navy-700 hover:bg-navy-50" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                <ConfirmDelete label="" onConfirm={() => remove(it._id)} />
              </li>
            );
          })}
        </ul>
      </section>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?._id ? "Edit tile" : "Add tile"} wide>
        {editing && (
          <TileForm
            initial={editing}
            products={products}
            productById={productById}
            currency={currency}
            onSaved={(saved) => {
              setItems((x) => (x.some((it) => it._id === saved._id) ? x.map((it) => (it._id === saved._id ? saved : it)) : [...x, saved]));
              setEditing(null);
              router.refresh();
            }}
          />
        )}
      </Modal>
    </div>
  );
}

function TileForm({
  initial,
  products,
  productById,
  currency,
  onSaved,
}: {
  initial: Draft;
  products: FeaturedProductRef[];
  productById: Map<string, FeaturedProductRef>;
  currency: string;
  onSaved: (item: FeaturedItemDTO) => void;
}) {
  const toast = useToast();
  const [d, setD] = useState<Draft>(initial);
  const [busy, setBusy] = useState(false);
  const p = d.product ? productById.get(d.product) ?? null : null;
  const tile = resolveTile({ ...d, _id: d._id ?? "draft" }, p);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const saved = await adminApi<FeaturedItemDTO>(
        d._id ? `/api/admin/content/featured-items/${d._id}` : "/api/admin/content/featured-items",
        d._id ? "PUT" : "POST",
        body(d)
      );
      toast("success", "Tile saved");
      onSaved({ ...saved, _id: String(saved._id), product: saved.product ? String(saved.product) : null });
    } catch (err) {
      toast("error", (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-6 md:grid-cols-[1fr_220px]">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="admin-label">Product</label>
          <select className="admin-input" value={d.product ?? ""} onChange={(e) => set("product", e.target.value || null)}>
            <option value="">— None (custom tile) —</option>
            {products.map((x) => (
              <option key={x._id} value={x._id}>{x.name}{x.categoryName ? ` · ${x.categoryName}` : ""}</option>
            ))}
          </select>
          <p className="mt-1 text-xs text-gray-500">Picking a product fills in the name, photo, price and link automatically. Anything you type below overrides it.</p>
        </div>
        <div>
          <label className="admin-label">Title{!p && " *"}</label>
          <input className="admin-input" value={d.title} maxLength={80} placeholder={p?.name} onChange={(e) => set("title", e.target.value)} />
        </div>
        <div>
          <label className="admin-label">Subtitle</label>
          <input className="admin-input" value={d.subtitle} maxLength={80} placeholder={p ? p.categoryName || p.optionsLabel : "Matte · Gloss · UV"} onChange={(e) => set("subtitle", e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <ImageField value={d.image} onChange={(v) => set("image", v)} label="Image (landscape works best, e.g. 800 × 533)" />
          {p?.image && !d.image && <p className="mt-1 text-xs text-gray-500">Leave empty to use the product&apos;s own photo.</p>}
        </div>
        <div className="sm:col-span-2">
          <label className="admin-label">Badge</label>
          <div className="flex flex-wrap items-center gap-2">
            <input className="admin-input max-w-[180px]" value={d.badge} maxLength={24} placeholder="None" onChange={(e) => set("badge", e.target.value)} />
            {BADGE_PRESETS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => set("badge", d.badge === b ? "" : b)}
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${d.badge === b ? "border-navy-700 bg-navy-700 text-white" : "border-gray-300 text-gray-600 hover:border-navy-600"}`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="admin-label">Price ({currency})</label>
          <input
            type="number"
            step="0.01"
            min="0"
            className="admin-input"
            value={d.price ?? ""}
            placeholder={p ? String(p.startingPrice) : "Blank = “Get a quote”"}
            onChange={(e) => set("price", e.target.value === "" ? null : Number(e.target.value))}
          />
        </div>
        <div>
          <label className="admin-label">Price per</label>
          <input className="admin-input" value={d.unitLabel} maxLength={24} placeholder={p ? (p.minQuantity > 1 ? `${p.minQuantity} pcs` : "pc") : "pc, sheet, 100 pcs…"} onChange={(e) => set("unitLabel", e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="admin-label">Link{!p && " *"}</label>
          <input className="admin-input" value={d.link} placeholder={p ? `/product/${p.slug}` : "/products?category=…"} onChange={(e) => set("link", e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <Toggle checked={d.isActive} onChange={(v) => set("isActive", v)} label="Show on homepage" />
        </div>
      </div>

      {/* Single-tile preview */}
      <div>
        <p className="admin-label">Preview</p>
        <div className="rounded-2xl bg-surface p-3">
          <div className="flex flex-col rounded-2xl bg-white p-2.5 shadow-sm">
            <div className="relative aspect-[3/2] overflow-hidden rounded-xl bg-gray-100">
              {tile.image ? (
                <img src={tile.image} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-navy-700" style={{ background: `linear-gradient(135deg, ${tile.color} 0%, #fff 120%)` }}><Glyph value={tile.icon} className="h-10 w-10" /></div>
              )}
              {tile.badge && <span className="absolute top-2 left-2 rounded-md bg-navy-900 px-2 py-0.5 text-[10px] font-bold text-white">{tile.badge}</span>}
            </div>
            <p className="mt-2.5 truncate px-1 text-sm font-bold">{tile.title}</p>
            <p className="truncate px-1 text-[11px] text-gray-500">{tile.subtitle || " "}</p>
            <p className="mt-2 truncate px-1 text-sm">
              {tile.price !== null ? (
                <>
                  <span className="font-extrabold text-ink-900">{formatPrice(tile.price, currency)}</span>
                  {tile.unit && <span className="text-[11px] text-gray-500"> / {tile.unit}</span>}
                </>
              ) : (
                <span className="text-xs font-semibold text-gray-500">Get a quote</span>
              )}
            </p>
          </div>
        </div>
        <p className="mt-2 truncate text-xs text-gray-500">Opens {tile.href}</p>
      </div>

      <div className="flex justify-end border-t pt-4 md:col-span-2">
        <button disabled={busy} className="btn-navy !py-2">{busy ? "Saving…" : "Save tile"}</button>
      </div>
    </form>
  );
}
