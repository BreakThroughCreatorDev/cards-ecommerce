"use client";
import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MessageCircle } from "lucide-react";

/**
 * "Confirm on WhatsApp" button for the order confirmation page. Right after checkout (?wa=1) it also
 * tries to open WhatsApp by itself once; if the browser blocks that, the button is there to tap.
 */
export function WhatsAppConfirm({ link }: { link: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (params.get("wa") !== "1") return;
    // Open once per order, even if the effect runs twice (React dev mode) or the page is revisited.
    const key = `wa-opened:${pathname}`;
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, "1");
      window.open(link, "_blank", "noopener");
    }
    // Don't open it again on refresh.
    const next = new URLSearchParams(params);
    next.delete("wa");
    router.replace(`${pathname}?${next}`, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <a
      href={link}
      target="_blank"
      rel="noopener"
      className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:bg-[#1ebe5b] sm:w-auto"
    >
      <MessageCircle className="h-5 w-5" /> Confirm order on WhatsApp
    </a>
  );
}
