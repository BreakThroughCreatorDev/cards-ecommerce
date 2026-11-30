"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const SELECTOR = "[data-reveal],[data-stagger]";

/**
 * Site-wide scroll-reveal driver. Watches every [data-reveal] / [data-stagger] element and adds
 * .is-visible when it scrolls into view (globals.css does the animating). Re-scans on navigation
 * and on DOM changes so client-rendered sections animate too.
 */
export function ScrollReveal() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    if (typeof IntersectionObserver === "undefined") return;

    const bound = new WeakSet<Element>();
    const timers = new Set<ReturnType<typeof setTimeout>>();

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target;
          el.classList.add("is-visible");
          io.unobserve(el);
          const t = setTimeout(() => {
            el.classList.add("reveal-done");
            timers.delete(t);
          }, 1300);
          timers.add(t);
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.06 },
    );

    const bind = (el: Element) => {
      if (bound.has(el) || el.classList.contains("is-visible")) return;
      bound.add(el);
      io.observe(el);
    };
    const scan = (scope: Element | Document) => {
      if (scope instanceof Element && scope.matches(SELECTOR)) bind(scope);
      scope.querySelectorAll(SELECTOR).forEach(bind);
    };

    scan(document);
    root.classList.add("reveal-ready");

    const mo = new MutationObserver((muts) => {
      for (const m of muts) m.addedNodes.forEach((n) => n instanceof Element && scan(n));
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
      timers.forEach(clearTimeout);
    };
  }, [pathname]);

  return null;
}
