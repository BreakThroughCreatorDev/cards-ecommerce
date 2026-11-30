import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getAdminSession } from "@/lib/api";
import { LoginForm } from "@/components/admin/LoginForm";
import { getSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Admin Login", robots: { index: false } };

export default async function AdminLoginPage() {
  if (await getAdminSession()) redirect("/admin");
  const settings = await getSettings();
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-navy-900 via-navy-700 to-brand-500 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-2xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={settings.logoUrl || "/brand/logo.jpg"} alt="" className="mx-auto mb-3 h-16 w-16 rounded-full" />
        <p className="text-center text-2xl font-extrabold text-navy-700">{settings.siteName}</p>
        <p className="mt-1 text-center text-sm text-gray-500">Admin Portal</p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
