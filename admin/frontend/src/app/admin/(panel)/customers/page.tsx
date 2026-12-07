import { PageHeader } from "@/components/admin/ui";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { AdminSearchBar } from "@/components/admin/AdminSearchBar";
import { backend } from "@/lib/backend";
import { formatDate, formatPrice } from "@/utils/format";

export const metadata = { title: "Customers" };

interface Address { line1?: string; line2?: string; city?: string; emirate?: string; country?: string; postalCode?: string }
interface Row {
  _id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  orderCount: number;
  lastOrderAt: string | null;
  createdAt: string;
  addresses: Address[];
  orders: { orderNumber: string; total: number; currency: string; status: string; createdAt: string }[];
  totalSpent: number;
}

const addressText = (a: Address) => [a.line1, a.line2, a.city, a.emirate, a.country, a.postalCode].filter(Boolean).join(", ");
const waLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, "").replace(/^0+/, "")}`;

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; limit?: string }> }) {
  const sp = await searchParams;
  const { items: rows, total, page, limit } = await backend<{ items: Row[]; total: number; page: number; limit: number }>("/customers", {
    q: sp.q,
    page: sp.page,
    limit: sp.limit,
  });
  return (
    <div>
      <PageHeader title="Customers" description={`${total} customer${total === 1 ? "" : "s"} — created automatically at checkout.`} />
      <AdminSearchBar placeholder="Search name, email, phone, company…" />
      <div className="admin-card overflow-x-auto !p-0">
        <table className="w-full min-w-[980px]">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="th">Customer</th>
              <th className="th">Contact</th>
              <th className="th">Address</th>
              <th className="th">Orders</th>
              <th className="th">Total spent</th>
              <th className="th">Last order</th>
              <th className="th">Since</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((c) => (
              <tr key={c._id} className="align-top">
                <td className="td">
                  <p className="font-medium text-gray-900">{c.name}</p>
                  {c.company && <p className="text-xs text-gray-500">{c.company}</p>}
                </td>
                <td className="td">
                  <a href={`mailto:${c.email}`} className="block text-navy-700 hover:underline">{c.email}</a>
                  {c.phone && (
                    <a href={waLink(c.phone)} target="_blank" rel="noopener" className="block text-xs text-emerald-700 hover:underline" title="Chat on WhatsApp">
                      {c.phone}
                    </a>
                  )}
                </td>
                <td className="td max-w-[260px] text-sm">
                  {c.addresses.length ? (
                    c.addresses.map((a, i) => <p key={i} className={i ? "mt-1 text-xs text-gray-500" : ""}>{addressText(a)}</p>)
                  ) : (
                    "—"
                  )}
                </td>
                <td className="td text-sm">
                  <p className="font-medium">{c.orders.length || c.orderCount}</p>
                  {c.orders.slice(0, 5).map((o) => (
                    <p key={o.orderNumber} className="text-xs text-gray-500">
                      {o.orderNumber} · {formatPrice(o.total, o.currency)}
                    </p>
                  ))}
                  {c.orders.length > 5 && <p className="text-xs text-gray-400">+{c.orders.length - 5} more</p>}
                </td>
                <td className="td font-medium">{c.orders[0] ? formatPrice(c.totalSpent, c.orders[0].currency) : "—"}</td>
                <td className="td">{c.lastOrderAt ? formatDate(c.lastOrderAt) : "—"}</td>
                <td className="td">{formatDate(c.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-sm text-gray-500">{sp.q ? "No customers match your search." : "No customers yet."}</p>}
      </div>
      {total > 0 && <AdminPagination basePath="/admin/customers" params={{ q: sp.q }} page={page} limit={limit} total={total} />}
    </div>
  );
}
