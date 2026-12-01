"use client";
import { useState } from "react";
import { adminApi } from "@/lib/adminClient";
import { Toggle, useToast } from "./ui";

interface Row { _id: string; name: string; category: string; isFeatured: boolean; isActive: boolean }

/** Pick which products appear in the homepage "Featured Products" section. */
export function FeaturedManager({ products }: { products: Row[] }) {
  const toast = useToast();
  const [rows, setRows] = useState(products);
  const [q, setQ] = useState("");
  const [onlyFeatured, setOnlyFeatured] = useState(true);
  const shown = rows.filter((r) => (!onlyFeatured || r.isFeatured) && r.name.toLowerCase().includes(q.toLowerCase()));

  async function toggle(id: string, v: boolean) {
    setRows((r) => r.map((x) => (x._id === id ? { ...x, isFeatured: v } : x)));
    try { await adminApi(`/api/admin/products/${id}`, "PATCH", { isFeatured: v }); }
    catch (e) { toast("error", (e as Error).message); setRows((r) => r.map((x) => (x._id === id ? { ...x, isFeatured: !v } : x))); }
  }

  return (
    <div className="admin-card">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input className="admin-input max-w-xs" placeholder="Filter products…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Toggle checked={onlyFeatured} onChange={setOnlyFeatured} label="Show featured only" />
        <span className="text-sm text-gray-500">{rows.filter((r) => r.isFeatured).length} featured — used by the homepage strip until you add tiles under “Featured strip”, and by the “Featured” filter</span>
      </div>
      <ul className="divide-y">
        {shown.map((r) => (
          <li key={r._id} className="flex items-center justify-between gap-3 py-2.5">
            <span><span className="font-medium">{r.name}</span> <span className="text-xs text-gray-500">· {r.category}</span>{!r.isActive && <span className="ml-2 text-xs text-red-500">(inactive)</span>}</span>
            <Toggle checked={r.isFeatured} onChange={(v) => toggle(r._id, v)} />
          </li>
        ))}
        {shown.length === 0 && <li className="py-4 text-sm text-gray-500">No products match.</li>}
      </ul>
    </div>
  );
}
