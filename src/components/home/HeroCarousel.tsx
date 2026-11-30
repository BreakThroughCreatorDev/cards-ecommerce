"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useState } from "react";
import { BadgeCheck, CreditCard, Package, Shirt, Signpost, Sparkles } from "lucide-react";
import type { BannerDTO } from "@/services/content";

const THEMES: Record<BannerDTO["theme"], string> = {
  blue: "from-navy-900 via-navy-700 to-violet-brand",
  dark: "from-navy-950 via-navy-900 to-navy-700",
  orange: "from-accent-600 via-accent-500 to-amber-400",
  green: "from-emerald-900 via-teal-700 to-cyan-500",
  purple: "from-violet-950 via-violet-brand to-fuchsia-500",
};

/** Right-hand visual: the banner photo in a tilted frame with floating info chips. */
function PhotoArt({ src, kind }: { src: string; kind: BannerDTO["illustration"] }) {
  const Icon = KIND_ICON[kind] ?? Sparkles;
  return (
    <div className="relative h-[300px] w-full max-w-[400px] lg:h-[320px]" data-tilt aria-hidden>
      <div className="absolute inset-y-4 right-4 left-12 rotate-[5deg] rounded-[26px] bg-gradient-to-br from-accent-400/70 to-violet-brand/70 blur-[1px]" />
      <div className="absolute inset-y-0 right-8 left-8 -rotate-[2deg] overflow-hidden rounded-[26px] bg-white/10 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.55)] ring-4 ring-white/80">
        <img src={src} alt="" className="h-full w-full animate-[heroZoom_7s_ease-out_both] object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />
      </div>
      <div className="animate-float absolute top-6 -left-1 flex items-center gap-2.5 rounded-2xl bg-white/95 px-3.5 py-2.5 text-ink-900 shadow-xl">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-navy-600 to-violet-brand text-white">
          <Icon className="h-4 w-4" />
        </span>
        <span className="text-xs leading-tight font-bold">Instant online<br /><span className="font-medium text-ink-500">pricing</span></span>
      </div>
      <div className="animate-float-slow absolute -right-2 bottom-8 flex items-center gap-2.5 rounded-2xl bg-white/95 px-3.5 py-2.5 text-ink-900 shadow-xl [animation-delay:-3s]">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 text-white">
          <BadgeCheck className="h-4 w-4" />
        </span>
        <span className="text-xs leading-tight font-bold">Free artwork<br /><span className="font-medium text-ink-500">check</span></span>
      </div>
    </div>
  );
}

const KIND_ICON: Partial<Record<BannerDTO["illustration"], typeof Sparkles>> = {
  cards: CreditCard,
  apparel: Shirt,
  packaging: Package,
  signage: Signpost,
};

/** Shown when a banner has no photo: the category icon in layered glass tiles. */
function IconArt({ kind }: { kind: BannerDTO["illustration"] }) {
  if (kind === "none") return null;
  const Icon = KIND_ICON[kind] ?? Sparkles;
  return (
    <div className="relative h-72 w-full max-w-md" aria-hidden>
      <div className="animate-float-slow absolute top-10 left-10 h-48 w-48 rotate-[-8deg] rounded-[32px] border border-white/20 bg-white/10 backdrop-blur" />
      <div className="animate-float absolute top-16 left-24 flex h-48 w-48 rotate-[6deg] items-center justify-center rounded-[32px] bg-white text-navy-700 shadow-2xl">
        <Icon className="h-24 w-24" strokeWidth={1.25} />
      </div>
    </div>
  );
}

export function HeroCarousel({ banners }: { banners: BannerDTO[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || banners.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % banners.length), 6000);
    return () => clearInterval(t);
  }, [paused, banners.length]);

  if (!banners.length) return null;
  const b = banners[i];

  return (
    <section
      className={`neon-border animate-gradient relative overflow-hidden rounded-[28px] bg-gradient-to-br ${THEMES[b.theme]} text-white shadow-[0_30px_60px_-30px_rgb(61_39_102/0.6)]`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
    >
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]" aria-hidden />
      <span className="animate-blob pointer-events-none absolute -top-20 -right-16 h-72 w-72 rounded-full bg-fuchsia-400/20 blur-2xl" aria-hidden />
      <span className="animate-blob pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-white/5 [animation-delay:-4s]" aria-hidden />
      <div className="relative grid min-h-[380px] items-center gap-6 px-6 py-12 sm:px-12 md:grid-cols-[1.15fr_1fr] lg:min-h-[400px]">
        <div key={b._id} className="animate-[fadeIn_.6s_cubic-bezier(.22,1,.36,1)]">
          {b.badge && (
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-white backdrop-blur">
              <span className="glow-pulse h-1.5 w-1.5 rounded-full bg-accent-400" aria-hidden />
              {b.badge}
            </span>
          )}
          <h1 className="mt-5 text-3xl leading-[1.1] font-extrabold sm:text-4xl lg:text-[46px]"><HeroTitle text={b.title} /></h1>
          {b.subtitle && <p className="mt-4 max-w-lg text-base leading-relaxed text-white/75">{b.subtitle}</p>}
          <div className="mt-7 flex flex-wrap gap-3">
            {b.ctaLabel && (
              <Link href={b.ctaLink || "/products"} className="btn shine rounded-full bg-white px-6 py-3 text-ink-900 shadow-lg transition hover:-translate-y-0.5 hover:bg-navy-50">
                {b.ctaLabel} <span aria-hidden>→</span>
              </Link>
            )}
            {b.secondaryCtaLabel && (
              <Link href={b.secondaryCtaLink || "/contact"} className="btn-ghost-light !rounded-full !px-6 !py-3">{b.secondaryCtaLabel}</Link>
            )}
          </div>
        </div>
        <div key={`art-${b._id}`} className="hidden animate-[artIn_.8s_cubic-bezier(.22,1,.36,1)] justify-center md:flex">
          {b.image ? <PhotoArt key={b.image} src={b.image} kind={b.illustration} /> : <IconArt kind={b.illustration} />}
        </div>
      </div>
      {banners.length > 1 && (
        <div className="absolute bottom-6 left-6 flex gap-2 sm:left-11">
          {banners.map((x, idx) => (
            <button
              key={x._id}
              onClick={() => setI(idx)}
              className={`h-1.5 rounded-full transition-all duration-500 ${idx === i ? "w-8 bg-white" : "w-1.5 bg-white/40 hover:bg-white/70"}`}
              aria-label={`Show slide ${idx + 1}`}
              aria-current={idx === i}
            />
          ))}
        </div>
      )}
      <style>{`@keyframes fadeIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}@keyframes artIn{from{opacity:0;transform:translateX(30px) scale(.95)}to{opacity:1;transform:none}}@keyframes heroZoom{from{transform:scale(1.12)}to{transform:scale(1)}}`}</style>
    </section>
  );
}

/** Headline with its last two words in animated neon. */
function HeroTitle({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  if (words.length < 3) return <span className="glow-text">{text}</span>;
  const head = words.slice(0, -2).join(" ");
  const tail = words.slice(-2).join(" ");
  return (
    <>
      {head} <span className="glow-text">{tail}</span>
    </>
  );
}
