import { Suspense } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { PageViewTracker } from "@/components/layout/PageViewTracker";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { Aurora, MotionFX } from "@/components/ui/MotionFX";
import { SettingsProvider } from "@/hooks/useSettings";
import { getSettings } from "@/services/settings";
import { getCategoryTree } from "@/services/catalog";

export const dynamic = "force-dynamic";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [settings, tree] = await Promise.all([getSettings(), getCategoryTree()]);
  return (
    <SettingsProvider value={settings}>
      <div className="theme-motion">
      <Aurora />
      <MotionFX />
      <Suspense fallback={<div className="h-[161px] border-b" />}>
        <Header settings={settings} tree={tree} />
      </Suspense>
      <main className="min-h-[60vh] animate-fade-in">{children}</main>
      <Footer settings={settings} tree={tree} />
      <PageViewTracker />
      <ScrollReveal />
      </div>
    </SettingsProvider>
  );
}
