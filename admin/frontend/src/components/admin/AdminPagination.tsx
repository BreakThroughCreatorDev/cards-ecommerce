import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * URL-driven pagination for admin tables: "Showing 21–40 of 95", Previous / Next, page numbers
 * (with … for long ranges) and a rows-per-page choice. Keeps the other query params (search, filters).
 */
export function AdminPagination({
  basePath,
  params,
  page,
  limit,
  total,
  limits = [10, 20, 50, 100],
}: {
  basePath: string;
  params: Record<string, string | undefined>;
  page: number;
  limit: number;
  total: number;
  limits?: number[];
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  const href = (patch: Record<string, number>) => {
    const p = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
    for (const [k, v] of Object.entries(patch)) p.set(k, String(v));
    if (p.get("page") === "1") p.delete("page");
    return `${basePath}?${p}`;
  };

  // 1 … 4 5 [6] 7 8 … 20
  const numbers: (number | "…")[] = [];
  for (let n = 1; n <= pages; n++) {
    if (n === 1 || n === pages || Math.abs(n - page) <= 2) numbers.push(n);
    else if (numbers[numbers.length - 1] !== "…") numbers.push("…");
  }

  const from = total ? (page - 1) * limit + 1 : 0;
  const to = Math.min(page * limit, total);
  const btn = "inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2.5 text-sm transition";
  const off = `${btn} pointer-events-none border-gray-200 text-gray-300`;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-gray-500">
        Showing <strong className="text-gray-900">{from}–{to}</strong> of <strong className="text-gray-900">{total}</strong>
      </p>
      <nav className="flex items-center gap-1" aria-label="Pagination">
        {page > 1 ? (
          <Link href={href({ page: page - 1, limit })} className={`${btn} bg-white hover:bg-gray-50`} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></Link>
        ) : (
          <span className={off} aria-hidden><ChevronLeft className="h-4 w-4" /></span>
        )}
        {numbers.map((n, i) =>
          n === "…" ? (
            <span key={`gap${i}`} className="px-1 text-gray-400">…</span>
          ) : (
            <Link
              key={n}
              href={href({ page: n, limit })}
              aria-current={n === page ? "page" : undefined}
              className={`${btn} ${n === page ? "border-navy-700 bg-navy-700 font-semibold text-white" : "bg-white hover:bg-gray-50"}`}
            >
              {n}
            </Link>
          )
        )}
        {page < pages ? (
          <Link href={href({ page: page + 1, limit })} className={`${btn} bg-white hover:bg-gray-50`} aria-label="Next page"><ChevronRight className="h-4 w-4" /></Link>
        ) : (
          <span className={off} aria-hidden><ChevronRight className="h-4 w-4" /></span>
        )}
      </nav>
      <div className="flex items-center gap-1.5 text-gray-500">
        Rows per page
        {limits.map((l) => (
          <Link key={l} href={href({ page: 1, limit: l })} className={`${btn} ${l === limit ? "border-navy-700 font-semibold text-navy-700" : "bg-white hover:bg-gray-50"}`}>
            {l}
          </Link>
        ))}
      </div>
    </div>
  );
}
