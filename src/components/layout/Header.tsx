"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Menu, Search, ShoppingCart, Upload, X } from "lucide-react";
import { Logo } from "./Logo";
import { Glyph, stripEmoji } from "@/components/ui/Glyph";
import { useCart } from "@/store/cart";
import type { CategoryDTO, SiteSettingsDTO } from "@/types";

export function Header({ settings, tree }: { settings: SiteSettingsDTO; tree: CategoryDTO[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const count = useCart((s) => s.items.length);
  const hydrated = useCart((s) => s.hydrated);
  const menu = tree.filter((c) => c.showInMenu !== false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    router.push(term ? `/products?q=${encodeURIComponent(term)}` : "/products");
    setMobileOpen(false);
  }

  return (
    <header
      className={`sticky top-0 z-40 border-b bg-white/85 backdrop-blur-xl transition-shadow duration-300 ${scrolled ? "border-slate-200/80 shadow-[0_8px_30px_-12px_rgb(15_23_42/0.18)]" : "border-slate-100"}`}
    >
      {/* Top bar */}
      <div className="bg-gradient-to-r from-navy-950 via-navy-800 to-violet-brand text-xs text-white/85">
        <div className="container-x flex h-9 items-center justify-between gap-4">
          <p className="flex items-center gap-2 truncate">
            <span className="hidden h-1.5 w-1.5 animate-pulse rounded-full bg-accent-400 sm:inline-block" aria-hidden />
                        {stripEmoji(settings.announcement)}
          </p>
          <nav className="hidden items-center gap-2 sm:flex">
            {settings.topLinks.map((l, i) => (
              <span key={l.href} className="flex items-center gap-2">
                {i > 0 && <span className="text-white/25">·</span>}
                <Link href={l.href} className="hover:text-white">{l.label}</Link>
              </span>
            ))}
          </nav>
        </div>
      </div>

      {/* Main row */}
      <div className="container-x flex h-[76px] items-center gap-4 lg:gap-10">
        <button className="-ml-1 rounded-xl p-2 hover:bg-navy-50 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
          <Menu className="h-6 w-6 text-ink-900" />
        </button>
        <Logo name={settings.siteName} logoUrl={settings.logoUrl} />

        <form onSubmit={submit} className="hidden max-w-2xl flex-1 md:flex" role="search">
          <div className="group flex w-full items-center gap-2 rounded-full border border-slate-200 bg-surface p-1.5 pl-5 transition focus-within:border-brand-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-500/15">
            <Search className="h-4 w-4 shrink-0 text-ink-500 group-focus-within:text-navy-600" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search business cards, mugs, banners, t-shirts…"
              className="w-full bg-transparent py-1.5 text-sm outline-none placeholder:text-ink-500"
              aria-label="Search products"
            />
            <button className="shrink-0 rounded-full bg-ink-900 px-5 py-2 text-xs font-semibold text-white transition hover:bg-navy-700">Search</button>
          </div>
        </form>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <Link
            href="/cart"
            className="group relative flex h-11 items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 text-sm font-semibold text-ink-700 transition hover:border-navy-200 hover:bg-navy-50 hover:text-navy-700"
            aria-label={`Cart, ${hydrated ? count : 0} items`}
          >
            <ShoppingCart className="h-[18px] w-[18px] transition-transform group-hover:-rotate-6" />
            <span className="hidden sm:inline">Cart</span>
            {hydrated && count > 0 && (
              <span className="animate-pop-in absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                {count}
              </span>
            )}
          </Link>
          <Link href="/upload-design" className="btn-primary hidden !rounded-full !px-5 sm:inline-flex">
            <Upload className="h-4 w-4" /> Upload Design
          </Link>
        </div>
      </div>

      {/* Mobile search */}
      <form onSubmit={submit} className="container-x pb-3 md:hidden" role="search">
        <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-surface p-1 pl-4 focus-within:border-brand-400 focus-within:bg-white">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…" className="w-full bg-transparent py-1.5 text-sm outline-none" aria-label="Search products" />
          <button className="rounded-full bg-ink-900 p-2.5 text-white" aria-label="Search"><Search className="h-4 w-4" /></button>
        </div>
      </form>

      {/* Category nav */}
      <nav className="hidden lg:block">
        <div className="container-x flex h-[54px] items-center gap-1">
          <AllProductsMenu tree={menu} />
          {menu.map((cat) => (
            <NavItem key={cat._id} cat={cat} />
          ))}
        </div>
      </nav>

      {mobileOpen && <MobileMenu tree={menu} settings={settings} onClose={closeMobile} />}
    </header>
  );
}

function NavItem({ cat }: { cat: CategoryDTO }) {
  const [open, setOpen] = useState(false);
  const kids = cat.children ?? [];
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <Link href={cat.path!} className="block rounded-full px-3.5 py-2 text-sm font-medium text-ink-700 transition hover:bg-navy-50 hover:text-navy-700">
        {cat.shortName || cat.name}
      </Link>
      {open && kids.length > 0 && (
        <div className="absolute top-full left-0 z-50 pt-1">
          <div className="animate-slide-down w-max max-w-[640px] rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_24px_60px_-20px_rgb(15_23_42/0.3)]">
            <div className={kids.length > 8 ? "grid grid-cols-3 gap-x-6 gap-y-1" : "grid gap-1"}>
              {kids.map((k) => (
                <div key={k._id}>
                  <Link href={k.path!} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ink-700 hover:bg-navy-50 hover:text-navy-700">
                    <Glyph value={k.icon} className="h-4 w-4 shrink-0 text-navy-600" /> {k.name}
                  </Link>
                  {k.children?.map((g) => (
                    <Link key={g._id} href={g.path!} className="block rounded-md py-1 pr-2 pl-8 text-xs text-ink-500 hover:text-navy-700">
                      {g.name}
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AllProductsMenu({ tree }: { tree: CategoryDTO[] }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const current = tree[active];
  return (
    <div ref={ref} className="relative mr-4">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full bg-gradient-to-r from-navy-600 to-violet-brand px-4 py-2 text-sm font-semibold text-white shadow-glow transition hover:brightness-110"
        aria-expanded={open}
      >
        <Menu className="h-4 w-4" /> All Products
      </button>
      {open && current && (
        <div className="animate-slide-down absolute top-full left-0 z-50 mt-2 flex w-[760px] overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_30px_80px_-24px_rgb(15_23_42/0.35)]">
          <ul className="w-60 border-r border-gray-100 bg-surface py-2">
            {tree.map((c, i) => (
              <li key={c._id}>
                <button
                  onMouseEnter={() => setActive(i)}
                  onClick={() => setActive(i)}
                  className={`mx-2 flex w-[calc(100%-1rem)] items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition ${i === active ? "bg-white font-semibold text-navy-700 shadow-sm" : "text-ink-700 hover:bg-white/60"}`}
                >
                  <Glyph value={c.icon} className="h-4 w-4 shrink-0 text-navy-600" /> {c.name}
                </button>
              </li>
            ))}
          </ul>
          <div className="flex-1 p-5">
            <Link href={current.path!} onClick={() => setOpen(false)} className="mb-3 inline-block text-base font-bold text-navy-700 hover:underline">
              {current.name} →
            </Link>
            <div className="grid grid-cols-2 gap-1">
              {(current.children ?? []).map((k) => (
                <div key={k._id}>
                  <Link href={k.path!} onClick={() => setOpen(false)} className="flex items-center gap-2 rounded px-2 py-1.5 text-sm text-ink-700 hover:bg-navy-50">
                    <Glyph value={k.icon} className="h-4 w-4 shrink-0 text-navy-600" /> {k.name}
                  </Link>
                  {k.children?.map((g) => (
                    <Link key={g._id} href={g.path!} onClick={() => setOpen(false)} className="block py-0.5 pl-9 text-xs text-ink-500 hover:text-navy-700">
                      {g.name}
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MobileMenu({ tree, settings, onClose }: { tree: CategoryDTO[]; settings: SiteSettingsDTO; onClose: () => void }) {
  const [expanded, setExpanded] = useState<string | null>(null);

  // Keep the page behind the menu still, and let Esc close it.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  // Rendered into <body>, not inside the header: the header's backdrop blur makes it the
  // containing block for `position: fixed`, which squeezed the menu into the header's height.
  return createPortal(
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="animate-fade-in absolute inset-0 bg-ink-900/50 backdrop-blur-sm" onClick={onClose} />
      <div className="absolute inset-y-0 left-0 flex w-[85%] max-w-sm animate-[drawerIn_.3s_cubic-bezier(.22,1,.36,1)] flex-col overflow-y-auto rounded-r-3xl bg-white shadow-2xl">
        <style>{`@keyframes drawerIn{from{transform:translateX(-100%)}to{transform:none}}`}</style>
        <div className="flex items-center justify-between border-b p-4">
          <Logo name={settings.siteName} logoUrl={settings.logoUrl} />
          <button onClick={onClose} aria-label="Close menu"><X className="h-6 w-6" /></button>
        </div>
        <nav className="flex-1 p-2">
          <Link href="/products" onClick={onClose} className="block rounded-md px-3 py-2.5 font-semibold text-navy-700">All Products</Link>
          {tree.map((c) => (
            <div key={c._id}>
              <div className="flex items-center">
                <Link href={c.path!} onClick={onClose} className="flex flex-1 items-center gap-2 rounded-md px-3 py-2.5 text-ink-900">
                  <Glyph value={c.icon} className="h-4 w-4 shrink-0 text-navy-600" /> {c.name}
                </Link>
                {!!c.children?.length && (
                  <button className="p-2" onClick={() => setExpanded(expanded === c._id ? null : c._id)} aria-label={`Expand ${c.name}`}>
                    <ChevronDown className={`h-4 w-4 transition ${expanded === c._id ? "rotate-180" : ""}`} />
                  </button>
                )}
              </div>
              {expanded === c._id && (
                <div className="mb-2 ml-9 border-l pl-3">
                  {c.children!.map((k) => (
                    <Link key={k._id} href={k.path!} onClick={onClose} className="block py-1.5 text-sm text-ink-700">{k.name}</Link>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
        <div className="space-y-2 border-t p-4">
          <Link href="/upload-design" onClick={onClose} className="btn-primary w-full"><Upload className="h-4 w-4" /> Upload Design</Link>
          <Link href="/bulk-order" onClick={onClose} className="btn-outline w-full">Bulk / Custom Quote</Link>
          {settings.topLinks.map((l) => (
            <Link key={l.href} href={l.href} onClick={onClose} className="block py-1 text-sm text-ink-500">{l.label}</Link>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
}
