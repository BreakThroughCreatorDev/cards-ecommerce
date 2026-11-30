/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight, ShoppingCart } from "lucide-react";
import { formatPrice } from "@/utils/format";
import { Glyph } from "@/components/ui/Glyph";
import type { FeaturedStripHeader, FeaturedTile } from "@/types";

/**
 * Compact "Featured Products" strip shown right under the hero: a bold intro card followed by
 * up to five product tiles. Scrolls horizontally on small screens. Content is managed in
 * Admin → Website Content → Featured strip. Also rendered in the admin as a live preview
 * (`preview` turns off the scroll-reveal hooks there).
 */
export function FeaturedStrip({
  header,
  tiles,
  currency,
  preview = false,
}: {
  header: FeaturedStripHeader;
  tiles: FeaturedTile[];
  currency: string;
  preview?: boolean;
}) {
  if (!header.enabled || !tiles.length) return null;
  const cols = Math.min(tiles.length, 5);

  return (
    <section className={preview ? "" : "container-x mt-6"} data-reveal={preview ? undefined : ""}>
      <div className="rounded-[28px] border border-slate-200/70 bg-surface p-2.5 sm:p-3">
        <div
          className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto lg:grid lg:overflow-visible"
          style={{ gridTemplateColumns: `minmax(0,1.1fr) repeat(${cols}, minmax(0,1fr))` }}
          data-stagger={preview ? undefined : ""}
        >
          {/* Intro card */}
          <Link
            href={header.ctaLink || "/products"}
            className="neon-border group animate-gradient relative flex min-h-[200px] w-[200px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl bg-gradient-to-br from-navy-700 via-violet-brand to-navy-600 p-5 text-white shadow-glow lg:w-auto"
          >
            <span className="animate-blob pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-accent-400/30 blur-md" aria-hidden />
            <span
              className="animate-blob pointer-events-none absolute -bottom-12 -left-8 h-28 w-28 rounded-full bg-white/10 [animation-delay:-4s]"
              aria-hidden
            />
            <h2 className="relative text-xl leading-tight font-extrabold">{header.title}</h2>
            {header.subtitle && <p className="relative mt-2 text-xs leading-relaxed text-white/85">{header.subtitle}</p>}
            {header.ctaLabel && (
              <span className="relative mt-auto flex items-center gap-1.5 pt-6 text-sm font-bold">
                {header.ctaLabel}
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1.5" />
              </span>
            )}
          </Link>

          {tiles.map((t) => (
            <Link
              key={t.id}
              href={t.href}
              data-spot
              data-tilt
              className="group card-lift flex w-[180px] shrink-0 snap-start flex-col rounded-2xl border border-slate-200/60 bg-white p-2.5 lg:w-auto"
            >
              <div className="relative aspect-[3/2] overflow-hidden rounded-xl bg-gray-100">
                {t.image ? (
                  <img
                    src={t.image}
                    alt={t.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-110"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center text-navy-700 transition-transform duration-500 group-hover:scale-110"
                    style={{ background: `linear-gradient(135deg, color-mix(in srgb, ${t.color} var(--tint-amt), var(--tint-base)) 0%, var(--tint-base) 120%)` }}
                    role="img"
                    aria-label={t.title}
                  >
                    <Glyph value={t.icon} className="h-10 w-10" strokeWidth={1.5} />
                  </div>
                )}
                {t.badge && (
                  <span className="animate-pop-in absolute top-2 left-2 rounded-full bg-ink-900/90 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm backdrop-blur [animation-delay:400ms]">
                    {t.badge}
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col px-1 pt-2.5 pb-0.5">
                <h3 className="truncate text-sm font-bold text-ink-900 transition-colors group-hover:text-navy-600">{t.title}</h3>
                {t.subtitle && <p className="truncate text-[11px] text-ink-500">{t.subtitle}</p>}
                <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                  {t.price !== null ? (
                    <p className="truncate text-sm">
                      <span className="font-extrabold text-ink-900">{formatPrice(t.price, currency)}</span>
                      {t.unit && <span className="text-[11px] text-ink-500"> / {t.unit}</span>}
                    </p>
                  ) : (
                    <span className="text-xs font-semibold text-ink-500">Get a quote</span>
                  )}
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-navy-50 text-navy-600 transition-all duration-300 group-hover:scale-110 group-hover:bg-gradient-to-br group-hover:from-navy-600 group-hover:to-violet-brand group-hover:text-white group-hover:shadow-md"
                    aria-hidden
                  >
                    <ShoppingCart className="group-hover-wiggle h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
