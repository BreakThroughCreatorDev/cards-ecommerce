import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { ProfileForm } from "@/components/admin/ProfileForm";
import { backend, type AdminMe } from "@/lib/backend";
import type { SiteSettingsDTO } from "@/types";

export const metadata = { title: "Settings" };

const TABS = [
  { key: "profile", label: "Admin profile" },
  { key: "website", label: "Website settings" },
  { key: "commerce", label: "Payment & shipping" },
];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "profile" } = await searchParams;
  const [me, settings] = await Promise.all([backend<AdminMe>("/auth/me"), backend<SiteSettingsDTO>("/settings")]);
  const session = me.admin;
  return (
    <div className="max-w-4xl">
      <PageHeader title="Settings" />
      <div className="mb-6 flex gap-1 border-b">
        {TABS.map((t) => (
          <Link key={t.key} href={`/admin/settings?tab=${t.key}`} className={`border-b-2 px-4 py-2.5 text-sm font-medium ${tab === t.key ? "border-navy-700 text-navy-700" : "border-transparent text-gray-500"}`}>{t.label}</Link>
        ))}
      </div>
      {tab === "profile" && session && <ProfileForm name={session.name} email={session.email} />}
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      {tab === "website" && <SettingsForm initial={settings as any} sections={["website"]} />}
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      {tab === "commerce" && <SettingsForm initial={settings as any} sections={["shipping", "payment"]} />}
    </div>
  );
}
