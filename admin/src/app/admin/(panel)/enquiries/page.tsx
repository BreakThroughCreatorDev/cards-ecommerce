import Link from "next/link";
import { Paperclip } from "lucide-react";
import { Badge, PageHeader } from "@/components/admin/ui";
import { AdminSearchBar } from "@/components/admin/AdminSearchBar";
import { connectDB, serialize } from "@/lib/db";
import { Enquiry } from "@/models";
import { escapeRegex, formatDateTime } from "@/utils/format";

export const metadata = { title: "Enquiries" };

interface Row { _id: string; type: string; name: string; email: string; company: string; productInterest: string; quantity: string; status: string; attachments: string[]; createdAt: string; subject: string }

export default async function EnquiriesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (sp.status) filter.status = sp.status;
  if (sp.type) filter.type = sp.type;
  if (sp.q) {
    const rx = new RegExp(escapeRegex(sp.q.slice(0, 80)), "i");
    filter.$or = [{ name: rx }, { email: rx }, { company: rx }, { productInterest: rx }, { message: rx }];
  }
  const page = Math.max(1, Number(sp.page) || 1);
  const [docs, total, counts] = await Promise.all([
    Enquiry.find(filter).sort({ createdAt: -1 }).skip((page - 1) * 50).limit(50).lean(),
    Enquiry.countDocuments(filter),
    Enquiry.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  const rows = serialize<Row[]>(docs);
  const countOf = (s: string) => counts.find((c: { _id: string }) => c._id === s)?.n ?? 0;

  return (
    <div>
      <PageHeader title="Bulk Enquiry Management" description="Bulk/custom quote requests, design service requests and contact messages." />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {["new", "in_progress", "quoted", "closed"].map((s) => (
          <Link key={s} href={`/admin/enquiries?status=${s}`} className={`admin-card !p-4 ${sp.status === s ? "ring-2 ring-navy-600" : ""}`}>
            <Badge value={s} />
            <p className="mt-2 text-2xl font-bold">{countOf(s)}</p>
          </Link>
        ))}
      </div>
      <AdminSearchBar
        placeholder="Search name, email, company, requirement…"
        filters={[
          { name: "type", label: "All types", options: [{ value: "bulk", label: "Bulk / custom quote" }, { value: "design_service", label: "Design service" }, { value: "contact", label: "Contact message" }] },
          { name: "status", label: "Any status", options: [{ value: "new", label: "New" }, { value: "in_progress", label: "In progress" }, { value: "quoted", label: "Quoted" }, { value: "closed", label: "Closed" }] },
        ]}
      />
      <div className="admin-card overflow-x-auto !p-0">
        <table className="w-full min-w-[800px]">
          <thead className="border-b bg-gray-50"><tr><th className="th">Customer</th><th className="th">Type</th><th className="th">Requirement</th><th className="th">Qty</th><th className="th">Received</th><th className="th">Status</th></tr></thead>
          <tbody className="divide-y">
            {rows.map((e) => (
              <tr key={e._id} className="hover:bg-gray-50">
                <td className="td"><Link href={`/admin/enquiries/${e._id}`} className="font-medium text-gray-900 hover:text-navy-700">{e.name}</Link><span className="block text-xs text-gray-500">{e.company || e.email}</span></td>
                <td className="td"><Badge value={e.type} label={e.type === "bulk" ? "Bulk quote" : e.type === "design_service" ? "Design" : "Contact"} /></td>
                <td className="td"><Link href={`/admin/enquiries/${e._id}`} className="flex items-center gap-1.5">{e.productInterest || e.subject || "General"}{e.attachments.length > 0 && <Paperclip className="h-3.5 w-3.5 text-gray-400" />}</Link></td>
                <td className="td">{e.quantity || "—"}</td>
                <td className="td whitespace-nowrap">{formatDateTime(e.createdAt)}</td>
                <td className="td"><Badge value={e.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-sm text-gray-500">No enquiries found.</p>}
      </div>
      {total > page * 50 && <Link href={`/admin/enquiries?${new URLSearchParams({ ...(sp as Record<string, string>), page: String(page + 1) })}`} className="btn-outline mt-4">Next page</Link>}
    </div>
  );
}
