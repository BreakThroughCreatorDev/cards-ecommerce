"use client";
import Link from "next/link";
import { STORE_URL } from "@/lib/storeUrl";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  BadgeDollarSign, ExternalLink, FileImage, FolderTree, Inbox, LayoutDashboard, LayoutTemplate, LogOut, Menu, Package, Settings, Users, X,
} from "lucide-react";
import { ToastProvider } from "./ui";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/pricing", label: "Pricing", icon: BadgeDollarSign },
  { href: "/admin/designs", label: "Designs", icon: FileImage },
  { href: "/admin/enquiries", label: "Bulk Enquiries", icon: Inbox },
  { href: "/admin/content", label: "Website Content", icon: LayoutTemplate },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminShell({ children, admin, siteName, badges }: { children: React.ReactNode; admin: { name: string; email: string }; siteName: string; badges: Record<string, number> }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function logout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));
  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2 border-b border-white/10 px-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo.jpg" alt="" className="h-8 w-8 rounded-full" />
        <span className="text-lg font-extrabold text-white">{siteName}</span>
        <span className="rounded bg-accent-500 px-1.5 py-0.5 text-[10px] font-bold text-white">ADMIN</span>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={() => setOpen(false)}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive(href) ? "bg-white/15 text-white" : "text-white/70 hover:bg-white/5 hover:text-white"}`}
          >
            <Icon className="h-4 w-4" />
            <span className="flex-1">{label}</span>
            {badges[href] > 0 && <span className="rounded-full bg-accent-500 px-1.5 text-[11px] font-bold text-white">{badges[href]}</span>}
          </Link>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <a href={STORE_URL} target="_blank" rel="noopener" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/70 hover:text-white">
          <ExternalLink className="h-4 w-4" /> View website
        </a>
        <button onClick={logout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/70 hover:text-white">
          <LogOut className="h-4 w-4" /> Log out
        </button>
      </div>
    </div>
  );

  return (
    <ToastProvider>
      <div className="min-h-screen bg-gray-50">
        <aside className="fixed inset-y-0 left-0 hidden w-60 bg-navy-900 lg:block">{sidebar}</aside>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-64 bg-navy-900">
              <button className="absolute top-4 right-3 text-white" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
              {sidebar}
            </aside>
          </div>
        )}
        <div className="lg:pl-60">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-white px-4 sm:px-6">
            <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-6 w-6" /></button>
            <div className="ml-auto flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-semibold">{admin.name}</p>
                <p className="text-xs text-gray-500">{admin.email}</p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-700 font-bold text-white">{admin.name.charAt(0)}</span>
            </div>
          </header>
          <main className="p-4 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </ToastProvider>
  );
}
