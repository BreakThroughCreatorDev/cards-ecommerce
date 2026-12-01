import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Eye, FileImage, FolderTree, Inbox, Package, ShoppingBag, Users } from "lucide-react";
import { backend } from "@/lib/backend";
import { Badge } from "@/components/admin/ui";
import { formatDate } from "@/utils/format";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const s = await backend<any>("/dashboard");
  const change = s.viewsPrev7 ? Math.round(((s.viewsLast7 - s.viewsPrev7) / s.viewsPrev7) * 100) : null;
  const maxViews = Math.max(1, ...s.traffic.map((d: { views: number }) => d.views));

  const cards = [
    { label: "Total products", value: s.products, sub: `${s.activeProducts} active · ${s.featured} featured`, icon: Package, href: "/admin/products", color: "bg-blue-50 text-blue-700" },
    { label: "Total categories", value: s.rootCategories, sub: `${s.subCategories} subcategories`, icon: FolderTree, href: "/admin/categories", color: "bg-emerald-50 text-emerald-700" },
    { label: "Total customers", value: s.customers, sub: `${s.ordersPlaced} orders placed`, icon: Users, href: "/admin/customers", color: "bg-violet-50 text-violet-700" },
    { label: "Page views (7 days)", value: s.viewsLast7, sub: change === null ? "No prior data" : `${change >= 0 ? "+" : ""}${change}% vs previous 7 days`, icon: Eye, href: "#traffic", color: "bg-orange-50 text-orange-700" },
    { label: "Uploaded designs", value: s.designs, sub: `${s.newDesigns} awaiting review`, icon: FileImage, href: "/admin/designs", color: "bg-pink-50 text-pink-700" },
    { label: "Open enquiries", value: s.openEnquiries, sub: `${s.enquiries} total`, icon: Inbox, href: "/admin/enquiries", color: "bg-amber-50 text-amber-700" },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <p className="mt-1 text-sm text-gray-500">Overview of your store.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ label, value, sub, icon: Icon, href, color }) => (
          <Link key={label} href={href} className="admin-card flex items-start gap-4 transition hover:shadow-md">
            <span className={`flex h-11 w-11 items-center justify-center rounded-lg ${color}`}><Icon className="h-5 w-5" /></span>
            <div>
              <p className="text-sm text-gray-500">{label}</p>
              <p className="text-2xl font-bold">{value.toLocaleString()}</p>
              <p className="text-xs text-gray-500">{sub}</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section id="traffic" className="admin-card">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Website traffic — last 14 days</h2>
            {change !== null && (
              <span className={`flex items-center gap-1 text-sm font-semibold ${change >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                {change >= 0 ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}{Math.abs(change)}%
              </span>
            )}
          </div>
          <div className="mt-6 flex h-48 items-end gap-1.5" role="img" aria-label="Daily page views bar chart">
            {s.traffic.map((d: { day: string; views: number }) => (
              <div key={d.day} className="group relative flex h-full flex-1 flex-col justify-end">
                <div className="rounded-t bg-navy-600 transition group-hover:bg-accent-500" style={{ height: `${Math.max(2, (d.views / maxViews) * 100)}%` }} />
                <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 rounded bg-gray-900 px-1.5 py-0.5 text-[10px] whitespace-nowrap text-white group-hover:block">{d.views} views</span>
                <span className="mt-1 text-center text-[10px] text-gray-400">{d.day.slice(8)}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="admin-card">
          <h2 className="font-semibold">Top pages (7 days)</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {s.topPages.length === 0 && <li className="text-gray-500">No visits recorded yet.</li>}
            {s.topPages.map((p: { _id: string; views: number }) => (
              <li key={p._id} className="flex justify-between gap-3">
                <span className="truncate text-gray-700">{p._id}</span>
                <span className="font-semibold">{p.views}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <section className="admin-card">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Recent enquiries</h2>
            <Link href="/admin/enquiries" className="text-sm text-navy-700 hover:underline">View all</Link>
          </div>
          <ul className="mt-3 divide-y text-sm">
            {s.recentEnquiries.length === 0 && <li className="py-3 text-gray-500">No enquiries yet.</li>}
            {s.recentEnquiries.map((e: { _id: string; name: string; type: string; status: string; createdAt: string; productInterest: string }) => (
              <li key={e._id}>
                <Link href={`/admin/enquiries/${e._id}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-navy-700">
                  <span><span className="font-medium">{e.name}</span> <span className="text-gray-500">· {e.productInterest || "General"}</span></span>
                  <span className="flex items-center gap-2"><Badge value={e.type} /><Badge value={e.status} /></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="admin-card">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Recent design uploads</h2>
            <Link href="/admin/designs" className="text-sm text-navy-700 hover:underline">View all</Link>
          </div>
          <ul className="mt-3 divide-y text-sm">
            {s.recentDesigns.length === 0 && <li className="py-3 text-gray-500">No designs uploaded yet.</li>}
            {s.recentDesigns.map((d: { _id: string; originalName: string; productName: string; createdAt: string; status: string }) => (
              <li key={d._id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0"><span className="block truncate font-medium">{d.originalName}</span><span className="text-xs text-gray-500">{d.productName || "—"} · {formatDate(d.createdAt)}</span></span>
                <Badge value={d.status} />
              </li>
            ))}
          </ul>
        </section>
      </div>
      <p className="mt-6 flex items-center gap-2 text-xs text-gray-400"><ShoppingBag className="h-3.5 w-3.5" /> Order management will be available in a future phase.</p>
    </div>
  );
}
