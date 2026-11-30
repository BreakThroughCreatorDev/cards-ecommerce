import { PageHeader } from "@/components/admin/ui";
import { AdminSearchBar } from "@/components/admin/AdminSearchBar";
import { DesignGrid, type DesignRow } from "@/components/admin/DesignGrid";
import { connectDB, serialize } from "@/lib/db";
import { UploadedFile } from "@/models";
import { escapeRegex } from "@/utils/format";

export const metadata = { title: "Designs" };

export default async function DesignsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await connectDB();
  const filter: Record<string, unknown> = { kind: sp.kind === "attachment" ? "attachment" : "design" };
  if (sp.status) filter.status = sp.status;
  if (sp.q) {
    const rx = new RegExp(escapeRegex(sp.q.slice(0, 80)), "i");
    filter.$or = [{ originalName: rx }, { productName: rx }, { customerName: rx }, { customerEmail: rx }, { orderNumber: rx }];
  }
  const page = Math.max(1, Number(sp.page) || 1);
  const [docs, total] = await Promise.all([
    UploadedFile.find(filter).sort({ createdAt: -1 }).skip((page - 1) * 48).limit(48).lean(),
    UploadedFile.countDocuments(filter),
  ]);
  return (
    <div>
      <PageHeader title="Design Management" description={`${total} uploaded file${total === 1 ? "" : "s"}. Preview, download and track review status of customer artwork.`} />
      <AdminSearchBar
        placeholder="Search by file, product, customer or order #"
        filters={[
          { name: "kind", label: "Customer designs", options: [{ value: "attachment", label: "Enquiry attachments" }] },
          { name: "status", label: "Any status", options: [{ value: "new", label: "New" }, { value: "reviewed", label: "Reviewed" }, { value: "approved", label: "Approved" }, { value: "needs_changes", label: "Needs changes" }] },
        ]}
      />
      <DesignGrid designs={serialize<DesignRow[]>(docs)} />
      {total > page * 48 && <p className="mt-4 text-sm text-gray-500">Showing the latest {page * 48}. Refine your search to see more.</p>}
    </div>
  );
}
