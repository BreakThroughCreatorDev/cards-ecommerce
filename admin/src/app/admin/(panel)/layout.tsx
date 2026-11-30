import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { getAdminSession } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Enquiry, UploadedFile } from "@/models";
import { getSettings } from "@/services/settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false } };

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  // Middleware already guards /admin, this is defence in depth for server rendering.
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  await connectDB();
  const [settings, newEnquiries, newDesigns] = await Promise.all([
    getSettings(),
    Enquiry.countDocuments({ status: "new" }),
    UploadedFile.countDocuments({ kind: "design", status: "new" }),
  ]);
  return (
    <AdminShell
      admin={{ name: session.name, email: session.email }}
      siteName={settings.siteName}
      badges={{ "/admin/enquiries": newEnquiries, "/admin/designs": newDesigns }}
    >
      {children}
    </AdminShell>
  );
}
