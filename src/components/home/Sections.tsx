/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Quote, Star, Upload, Palette } from "lucide-react";
import { ProductCard } from "@/components/product/ProductCard";
import { Glyph } from "@/components/ui/Glyph";
import { CountUp } from "@/components/ui/CountUp";
import type { CategoryDTO, ProductDTO, SiteSettingsDTO } from "@/types";
import type { PromotionDTO, TestimonialDTO } from "@/services/content";

function SectionHead({ title, eyebrow, href, linkLabel }: { title: string; eyebrow?: string; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-7 flex items-end justify-between gap-4" data-reveal>
      <div>
        {eyebrow && <p className="eyebrow mb-2"><span className="h-px w-6 bg-navy-600" aria-hidden />{eyebrow}</p>}
        <h2 className="text-2xl font-extrabold text-ink-900 sm:text-[32px]">{title}</h2>
      </div>
      {href && (
        <Link
          href={href}
          className="group flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-ink-900 transition hover:border-navy-200 hover:bg-navy-50 hover:text-navy-700"
        >
          {linkLabel} <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
        </Link>
      )}
    </div>
  );
}

export function PromoCard({ promo }: { promo: SiteSettingsDTO["promoCard"] }) {
  if (!promo.enabled) return null;
  return (
    <Link href={promo.href || "/bulk-order"} className="group card-lift relative flex items-center justify-between overflow-hidden rounded-3xl border border-navy-100 bg-gradient-to-br from-navy-50 via-transparent to-accent-50 p-5" data-spot>
      <div>
        <p className="text-gradient text-xl font-extrabold">{promo.title}</p>
        <p className="mt-1 text-sm text-ink-700">{promo.subtitle}</p>
      </div>
      <span className="animate-float flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-navy-600 shadow-soft"><Glyph value="box" className="h-6 w-6" /></span>
    </Link>
  );
}

export function CategoryGrid({ categories }: { categories: CategoryDTO[] }) {
  return (
    <section className="container-x mt-20">
      <SectionHead eyebrow="Browse" title="Shop by category" href="/products" linkLabel="All products" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8" data-stagger>
        {categories.map((c) => (
          <Link key={c._id} href={c.path!} data-spot data-tilt className="group rounded-3xl border border-slate-200/70 bg-white p-2.5 pb-4 text-center shadow-soft transition duration-300 hover:-translate-y-1.5 hover:border-navy-200 hover:shadow-[0_20px_40px_-20px_rgb(78_52_132/0.45)]">
            <div
              className="flex aspect-[1.3] items-center justify-center overflow-hidden rounded-2xl"
              style={{ background: `color-mix(in srgb, ${c.color} var(--tint-amt), var(--tint-base))` }}
            >
              {c.image ? (
                <img src={c.image} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
              ) : (
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/80 text-navy-700 shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6"><Glyph value={c.icon} className="h-7 w-7" /></span>
              )}
            </div>
            <p className="mt-3 truncate px-1 text-sm font-bold text-ink-900 group-hover:text-navy-700">{c.shortName || c.name}</p>
            {c.tagline && <p className="truncate px-1 text-xs text-ink-500">{c.tagline}</p>}
          </Link>
        ))}
      </div>
    </section>
  );
}

export function PromotionsStrip({ promotions }: { promotions: PromotionDTO[] }) {
  if (!promotions.length) return null;
  return (
    <section className="container-x mt-14">
      <div className="grid gap-4 md:grid-cols-3" data-stagger>
        {promotions.map((p) => {
          const inner = (
            <div data-spot className="group card-lift flex h-full items-start gap-4 rounded-3xl border border-white/60 p-6" style={{ background: `color-mix(in srgb, ${p.color} var(--tint-amt), var(--tint-base))` }}>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-navy-600 shadow-soft transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6"><Glyph value={p.icon} className="h-6 w-6" /></span>
              <div>
                <p className="font-bold text-ink-900">{p.title}</p>
                <p className="mt-0.5 text-sm text-ink-700">{p.description}</p>
                {p.code && (
                  <span className="mt-2.5 inline-block rounded-lg border border-dashed border-navy-600/50 bg-white px-2.5 py-1 font-mono text-xs font-bold text-navy-700">
                    {p.code}
                  </span>
                )}
              </div>
            </div>
          );
          return p.link ? <Link key={p._id} href={p.link}>{inner}</Link> : <div key={p._id}>{inner}</div>;
        })}
      </div>
    </section>
  );
}

export function FeaturedProducts({ products, currency }: { products: ProductDTO[]; currency: string }) {
  if (!products.length) return null;
  return (
    <section className="container-x mt-20">
      <SectionHead eyebrow="Trending" title="Popular right now" href="/products?sort=popular" linkLabel="See all" />
      <div className="grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4" data-stagger>
        {products.map((p) => <ProductCard key={p._id} product={p} currency={currency} />)}
      </div>
    </section>
  );
}

export function HowItWorks({ steps }: { steps: SiteSettingsDTO["howItWorks"] }) {
  if (!steps.length) return null;
  return (
    <section className="relative mt-24 overflow-hidden bg-surface py-20">
      <div className="bg-dots pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" aria-hidden />
      <div className="container-x relative">
        <p className="eyebrow flex justify-center" data-reveal>Simple process</p>
        <h2 className="mt-2 text-center text-2xl font-extrabold sm:text-[32px]" data-reveal>How it works</h2>
        <p className="mt-2 text-center text-sm text-ink-500" data-reveal>From idea to doorstep in {steps.length} simple steps</p>
        <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4" data-stagger>
          {steps.map((s, i) => (
            <li key={i} data-spot className="group card-lift relative rounded-3xl border border-slate-200/70 bg-white p-7 text-center shadow-soft">
              <span className="absolute top-5 left-5 flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-navy-600 to-violet-brand text-xs font-bold text-white shadow-glow transition-transform duration-300 group-hover:scale-110">
                {i + 1}
              </span>
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-navy-50 text-navy-600 transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-110"><Glyph value={s.icon} className="h-8 w-8" /></span>
              <h3 className="mt-4 font-bold">{s.title}</h3>
              <p className="mt-1 text-sm text-ink-500">{s.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Testimonials({ items }: { items: TestimonialDTO[] }) {
  if (!items.length) return null;
  return (
    <section className="container-x mt-20">
      <SectionHead eyebrow="Reviews" title="Loved by businesses" />
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4" data-stagger>
        {items.slice(0, 4).map((t) => (
          <figure key={t._id} data-spot className="group card card-lift flex flex-col p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50"><Quote className="h-5 w-5 fill-navy-600 text-navy-600 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-12" /></span>
            <div className="mt-3 flex gap-0.5" aria-label={`${t.rating} out of 5 stars`}>
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className={`h-4 w-4 ${i < t.rating ? "fill-sun-400 text-sun-400" : "text-ink-300"}`} />
              ))}
            </div>
            <blockquote className="mt-3 flex-1 text-sm leading-relaxed text-ink-700">“{t.quote}”</blockquote>
            <figcaption className="mt-5 flex items-center gap-3">
              {t.avatar ? (
                <img src={t.avatar} alt="" className="h-10 w-10 rounded-full object-cover" />
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-navy-100 font-bold text-navy-700">
                  {t.name.charAt(0)}
                </span>
              )}
              <span>
                <span className="block text-sm font-semibold">{t.name}</span>
                <span className="block text-xs text-ink-500">{[t.role, t.company].filter(Boolean).join(", ")}</span>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

export function UploadCTA() {
  return (
    <section className="container-x mt-20" data-reveal>
      <div className="neon-border animate-gradient relative grid overflow-hidden rounded-[28px] bg-gradient-to-r from-navy-900 via-navy-700 to-violet-brand text-white shadow-[0_30px_60px_-30px_rgb(61_39_102/0.6)] md:grid-cols-2">
        <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_right,black,transparent)]" aria-hidden />
        <span className="animate-blob pointer-events-none absolute -top-16 left-1/3 h-48 w-48 rounded-full bg-white/10" aria-hidden />
        <span className="animate-blob pointer-events-none absolute -right-10 -bottom-20 h-56 w-56 rounded-full bg-accent-500/20 [animation-delay:-5s]" aria-hidden />
        <div className="relative p-8 sm:p-10">
          <h2 className="text-2xl font-extrabold sm:text-3xl">Have a design ready?</h2>
          <p className="mt-2 text-white/85">Upload your PDF, PNG or JPG and we&apos;ll check it for free before printing.</p>
          <Link href="/upload-design" className="btn shine mt-6 rounded-full bg-white px-6 py-3 text-ink-900 shadow-lg hover:bg-navy-50"><Upload className="h-4 w-4" /> Upload Design</Link>
        </div>
        <div className="relative border-t border-white/15 bg-white/5 p-8 sm:p-10 md:border-t-0 md:border-l">
          <h2 className="text-2xl font-extrabold sm:text-3xl">Need a design?</h2>
          <p className="mt-2 text-white/85">Our in-house designers will create print-ready artwork for you.</p>
          <Link href="/design-services" className="btn-ghost-light mt-6 !rounded-full !px-6 !py-3"><Palette className="h-4 w-4" /> Request a Design</Link>
        </div>
      </div>
    </section>
  );
}

/** Two counter-scrolling ribbons: categories one way, store promises the other. Pauses on hover. */
export function MarqueeBand({ categories }: { categories: CategoryDTO[] }) {
  if (!categories.length) return null;
  const promises = ["Instant online pricing", "Free artwork check", "Bulk quotes within 2 hours", "In-house design service", "Delivery across the UAE", "Upload PDF, PNG or JPG"];
  const row = (items: React.ReactNode[], reverse = false) => (
    <div className="marquee py-2">
      <div className={`marquee-track gap-3 ${reverse ? "reverse" : ""}`}>
        {[0, 1].map((dup) => (
          <div key={dup} className="flex gap-3 pr-3" aria-hidden={dup === 1 || undefined}>
            {items}
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <section className="mt-14 border-y border-slate-200 bg-surface/60 py-4" aria-label="What we print">
      {row(
        categories.map((c) => (
          <Link
            key={c._id}
            href={c.path!}
            className="group flex shrink-0 items-center gap-2.5 rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-ink-700 transition hover:border-navy-600 hover:text-navy-600 hover:shadow-glow"
          >
            <Glyph value={c.icon} className="h-4 w-4 text-navy-600 transition-transform group-hover:scale-125" />
            {c.shortName || c.name}
          </Link>
        ))
      )}
      {row(
        promises.map((p) => (
          <span key={p} className="flex shrink-0 items-center gap-3 px-2 text-lg font-extrabold whitespace-nowrap text-ink-500 uppercase">
            <span className="neon-text">{p}</span>
            <span className="text-accent-500" aria-hidden>✦</span>
          </span>
        )),
        true
      )}
    </section>
  );
}

/** Animated count-up numbers. Product and category counts come from the live catalogue. */
export function StatsBand({ productCount, categoryCount }: { productCount: number; categoryCount: number }) {
  const stats = [
    { value: productCount, suffix: "+", label: "Products to customise" },
    { value: categoryCount, suffix: "", label: "Print categories" },
    { value: 2, suffix: " hr", label: "Bulk quote turnaround" },
    { value: 100, suffix: "%", label: "Artwork checked before print" },
  ];
  return (
    <section className="container-x mt-14">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" data-stagger>
        {stats.map((s) => (
          <div key={s.label} data-spot className="neon-border rounded-3xl border border-slate-200 bg-white p-6 text-center">
            <p className="neon-text text-4xl font-extrabold sm:text-5xl">
              <CountUp to={s.value} suffix={s.suffix} />
            </p>
            <p className="mt-2 text-sm font-medium text-ink-500">{s.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
