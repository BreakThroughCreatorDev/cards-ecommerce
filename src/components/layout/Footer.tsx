import Link from "next/link";
import { ArrowRight, Clock, Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "./Logo";
import type { CategoryDTO, SiteSettingsDTO } from "@/types";

export function Footer({ settings, tree }: { settings: SiteSettingsDTO; tree: CategoryDTO[] }) {
  const c = settings.contact;
  return (
    <footer className="relative mt-24 overflow-hidden bg-navy-950 text-white/70">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[60rem] -translate-x-1/2 rounded-full bg-violet-brand/25 blur-3xl" aria-hidden />
      {/* CTA band */}
      <div className="container-x relative pt-14">
        <div className="flex flex-col items-start justify-between gap-6 neon-border rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur sm:flex-row sm:items-center">
          <div>
            <p className="eyebrow !text-accent-400">Need it fast?</p>
            <h2 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">Get a custom quote within 2 hours.</h2>
          </div>
          <Link href="/bulk-order" className="btn-primary !rounded-full !px-6 !py-3">
            Request a quote <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
      <div className="container-x relative grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Logo name={settings.siteName} logoUrl={settings.logoUrl} light />
          <p className="mt-4 max-w-sm text-sm leading-relaxed">{settings.company.about || settings.tagline}</p>
          <ul className="mt-6 space-y-2.5 text-sm">
            {c.address && <li className="flex gap-2.5"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />{c.address}</li>}
            {c.phone && <li className="flex gap-2.5"><Phone className="h-4 w-4 shrink-0 text-accent-400" /><a href={`tel:${c.phone.replace(/\s/g, "")}`} className="hover:text-white">{c.phone}</a></li>}
            {c.email && <li className="flex gap-2.5"><Mail className="h-4 w-4 shrink-0 text-accent-400" /><a href={`mailto:${c.email}`} className="hover:text-white">{c.email}</a></li>}
            {c.hours && <li className="flex gap-2.5"><Clock className="h-4 w-4 shrink-0 text-accent-400" />{c.hours}</li>}
          </ul>
        </div>
        <div>
          <h3 className="mb-4 text-sm font-semibold tracking-wide text-white uppercase">Shop</h3>
          <ul className="space-y-2 text-sm">
            {tree.map((cat) => (
              <li key={cat._id}><Link href={cat.path!} className="hover:text-white">{cat.name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-4 text-sm font-semibold tracking-wide text-white uppercase">Company</h3>
          <ul className="space-y-2 text-sm">
            <li><Link href="/about" className="hover:text-white">About Us</Link></li>
            <li><Link href="/contact" className="hover:text-white">Contact Us</Link></li>
            <li><Link href="/design-services" className="hover:text-white">Design Services</Link></li>
            <li><Link href="/bulk-order" className="hover:text-white">Bulk Order / Custom Quote</Link></li>
            <li><Link href="/upload-design" className="hover:text-white">Upload Design</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-4 text-sm font-semibold tracking-wide text-white uppercase">Help</h3>
          <ul className="space-y-2 text-sm">
            <li><Link href="/faq" className="hover:text-white">FAQ</Link></li>
            <li><Link href="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
            <li><Link href="/terms-and-conditions" className="hover:text-white">Terms & Conditions</Link></li>
          </ul>
          {settings.social.length > 0 && (
            <>
              <h3 className="mt-6 mb-3 text-sm font-semibold tracking-wide text-white uppercase">Follow us</h3>
              <div className="flex flex-wrap gap-2">
                {settings.social.map((s) => (
                  <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="rounded-md bg-white/10 px-3 py-1.5 text-xs hover:bg-white/20">
                    {s.label}
                  </a>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-5 text-xs sm:flex-row">
          <p>© {new Date().getFullYear()} {settings.company.legalName || settings.siteName}. All rights reserved.</p>
          {settings.company.trn && <p>TRN: {settings.company.trn}</p>}
        </div>
      </div>
    </footer>
  );
}
