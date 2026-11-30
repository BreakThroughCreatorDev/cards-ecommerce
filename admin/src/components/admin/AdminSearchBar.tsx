"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";

/** URL-driven search + dropdown filters for admin list pages. */
export function AdminSearchBar({ placeholder = "Search…", filters = [] }: { placeholder?: string; filters?: { name: string; label: string; options: { value: string; label: string }[] }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  function apply(patch: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    next.delete("page");
    router.push(`${pathname}?${next}`);
  }

  return (
    <div className="mb-4 flex flex-wrap gap-2">
      <form onSubmit={(e) => { e.preventDefault(); apply({ q }); }} className="relative min-w-[220px] flex-1">
        <Search className="absolute top-2.5 left-3 h-4 w-4 text-gray-400" />
        <input className="admin-input !pl-9" placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} />
      </form>
      {filters.map((f) => (
        <select key={f.name} className="admin-input !w-auto" value={params.get(f.name) ?? ""} onChange={(e) => apply({ [f.name]: e.target.value })}>
          <option value="">{f.label}</option>
          {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ))}
    </div>
  );
}
