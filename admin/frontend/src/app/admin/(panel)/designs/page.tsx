import { PageHeader } from "@/components/admin/ui";
import { AdminSearchBar } from "@/components/admin/AdminSearchBar";
import { DesignGrid, type DesignRow } from "@/components/admin/DesignGrid";
import { backend } from "@/lib/backend";

export const metadata = { title: "Designs" };

export default async function DesignsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { items: docs, total, page, pageSize } = await backend<{ items: DesignRow[]; total: number; page: number; pageSize: number }>("/designs", {
    kind: sp.kind,
    status: sp.status,
    q: sp.q,
    page: sp.page,
  });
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
      <DesignGrid designs={docs} />
      {total > page * pageSize && <p className="mt-4 text-sm text-gray-500">Showing the latest {page * pageSize}. Refine your search to see more.</p>}
    </div>
  );
}
