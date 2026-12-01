import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { backend, type AdminMe } from "@/lib/backend";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false } };

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  // The backend validates the session cookie; no session → redirect to the login page.
  const me = await backend<AdminMe>("/auth/me");
  if (!me) redirect("/admin/login");
  return (
    <AdminShell
      admin={{ name: me.admin.name, email: me.admin.email }}
      siteName={me.siteName}
      badges={{ "/admin/enquiries": me.badges.enquiries, "/admin/designs": me.badges.designs }}
    >
      {children}
    </AdminShell>
  );
}
