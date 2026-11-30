/* eslint-disable @next/next/no-img-element */
import Link from "next/link";

/** The company mark bundled with the site (public/brand/logo.jpg). An uploaded logo replaces it. */
export const BRAND_MARK = "/brand/logo.jpg";

/**
 * Brand logo: the circular Breakthrough mark followed by the store name. A logo uploaded in
 * Admin → Settings is used as the mark instead.
 */
export function Logo({ name, logoUrl, light = false }: { name: string; logoUrl?: string; light?: boolean }) {
  return (
    <Link href="/" className="group flex shrink-0 items-center gap-2.5" aria-label={`${name} home`}>
      <img
        src={logoUrl || BRAND_MARK}
        alt=""
        width={44}
        height={44}
        className={`h-11 w-11 rounded-full object-cover shadow-sm transition-transform duration-500 group-hover:rotate-[8deg] ${light ? "ring-2 ring-white/20" : ""}`}
      />
      <span className="leading-none">
        <span className={`block text-[21px] font-extrabold tracking-tight ${light ? "text-white" : "text-navy-700"}`}>{name}</span>
        <span className="mt-1 block h-[3px] w-full rounded-full bg-gradient-to-r from-accent-500 via-navy-600 to-teal-brand" aria-hidden />
      </span>
    </Link>
  );
}
