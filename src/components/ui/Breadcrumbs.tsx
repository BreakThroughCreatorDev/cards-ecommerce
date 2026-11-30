import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-ink-500">
      <ol className="flex flex-wrap items-center gap-1">
        <li>
          <Link href="/" className="hover:text-navy-700">Home</Link>
        </li>
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1">
            <ChevronRight className="h-3.5 w-3.5" />
            {it.href && i < items.length - 1 ? (
              <Link href={it.href} className="hover:text-navy-700">{it.label}</Link>
            ) : (
              <span className="font-medium text-ink-900">{it.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
