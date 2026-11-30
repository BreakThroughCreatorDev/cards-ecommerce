import { PageHeader } from "@/components/admin/ui";
import { AdminSearchBar } from "@/components/admin/AdminSearchBar";
import { connectDB, serialize } from "@/lib/db";
import { Customer } from "@/models";
import { escapeRegex, formatDate } from "@/utils/format";

export const metadata = { title: "Customers" };

interface Row { _id: string; name: string; email: string; phone: string; company: string; orderCount: number; lastOrderAt: string | null; createdAt: string; addresses: { city: string; emirate: string }[] }

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  await connectDB();
  const filter = q ? { $or: ["name", "email", "phone", "company"].map((f) => ({ [f]: new RegExp(escapeRegex(q.slice(0, 80)), "i") })) } : {};
  const [docs, total] = await Promise.all([Customer.find(filter).sort({ createdAt: -1 }).limit(200).lean(), Customer.countDocuments(filter)]);
  const rows = serialize<Row[]>(docs);
  return (
    <div>
      <PageHeader title="Customers" description={`${total} customer${total === 1 ? "" : "s"} — created automatically at checkout.`} />
      <AdminSearchBar placeholder="Search name, email, phone, company…" />
      <div className="admin-card overflow-x-auto !p-0">
        <table className="w-full min-w-[760px]">
          <thead className="border-b bg-gray-50"><tr><th className="th">Name</th><th className="th">Contact</th><th className="th">Company</th><th className="th">Location</th><th className="th">Orders</th><th className="th">Last order</th><th className="th">Since</th></tr></thead>
          <tbody className="divide-y">
            {rows.map((c) => (
              <tr key={c._id}>
                <td className="td font-medium text-gray-900">{c.name}</td>
                <td className="td"><a href={`mailto:${c.email}`} className="text-navy-700 hover:underline">{c.email}</a><span className="block text-xs text-gray-500">{c.phone}</span></td>
                <td className="td">{c.company || "—"}</td>
                <td className="td">{c.addresses[0] ? `${c.addresses[0].city}, ${c.addresses[0].emirate}` : "—"}</td>
                <td className="td">{c.orderCount}</td>
                <td className="td">{c.lastOrderAt ? formatDate(c.lastOrderAt) : "—"}</td>
                <td className="td">{formatDate(c.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-sm text-gray-500">No customers yet.</p>}
      </div>
    </div>
  );
}
