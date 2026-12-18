// Framework-neutral settings logic, shared by the storefront (src/services/settings.ts adds React's
// request cache on top) and the NestJS admin backend (admin/backend).
import { eq, sql } from "drizzle-orm";
import { db, serialize } from "@/lib/db";
import { siteSettings } from "@/db/schema";
import type { SiteSettingsDTO } from "@/types";

// Structural fallbacks only — real business details live in the database
// (seeded by `npm run seed`, edited in Admin → Settings / Content).
export const FALLBACK: SiteSettingsDTO = {
  siteName: "Store",
  tagline: "",
  logoUrl: "",
  currency: "OMR",
  announcement: "",
  topLinks: [],
  contact: { email: "", phone: "", whatsapp: "", address: "", hours: "", mapUrl: "" },
  social: [],
  company: { legalName: "", trn: "", about: "", founded: "" },
  shipping: { standardCharge: 0, expressCharge: 0, freeThreshold: 0, standardDays: "", expressDays: "" },
  tax: { label: "VAT", rate: 0, inclusive: false },
  payment: { codEnabled: true, bankTransferEnabled: false, bankDetails: "", cardEnabled: false },
  howItWorks: [],
  promoCard: { title: "", subtitle: "", href: "/bulk-order", enabled: false },
  quickOrderEnabled: true,
  featuredStrip: {
    enabled: true,
    title: "Featured Products",
    subtitle: "Our most-ordered items this month, ready for your design.",
    ctaLabel: "View all",
    ctaLink: "/products?featured=1",
  },
  seo: { title: "", description: "" },
};

export function mergeSettings(doc: Partial<SiteSettingsDTO> | null): SiteSettingsDTO {
  if (!doc) return FALLBACK;
  return {
    ...FALLBACK,
    ...doc,
    contact: { ...FALLBACK.contact, ...doc.contact },
    company: { ...FALLBACK.company, ...doc.company },
    shipping: { ...FALLBACK.shipping, ...doc.shipping },
    tax: { ...FALLBACK.tax, ...doc.tax },
    payment: { ...FALLBACK.payment, ...doc.payment },
    promoCard: { ...FALLBACK.promoCard, ...doc.promoCard },
    featuredStrip: { ...FALLBACK.featuredStrip, ...doc.featuredStrip },
    seo: { ...FALLBACK.seo, ...doc.seo },
  };
}

export const loadSettings = (async (): Promise<SiteSettingsDTO> => {
  try {
    const [row] = await db.select({ data: siteSettings.data }).from(siteSettings).where(eq(siteSettings.key, "main")).limit(1);
    return mergeSettings(row ? serialize<SiteSettingsDTO>(row.data) : null);
  } catch (e) {
    console.error("Failed to load settings", e);
    return FALLBACK;
  }
});

/**
 * Saves settings sections. Top-level fields given here replace the stored ones; fields not given
 * are kept (e.g. saving the Featured strip header leaves the rest of the settings alone).
 */
export async function saveSettings(patch: Partial<SiteSettingsDTO>) {
  await db
    .insert(siteSettings)
    .values({ key: "main", data: patch })
    .onConflictDoUpdate({
      target: siteSettings.key,
      set: { data: sql`${siteSettings.data} || excluded.data`, updatedAt: new Date() },
    });
}

/** Payment methods currently available to customers (card requires keys + toggle). */
export function availablePaymentMethods(s: SiteSettingsDTO) {
  const methods: { id: "cod" | "bank_transfer" | "card"; label: string; description: string }[] = [];
  if (s.payment.codEnabled) methods.push({ id: "cod", label: "Cash / Card on Delivery", description: "Pay when your order arrives." });
  if (s.payment.bankTransferEnabled)
    methods.push({ id: "bank_transfer", label: "Bank Transfer", description: "We start printing once payment is received." });
  if (s.payment.cardEnabled && process.env.STRIPE_SECRET_KEY)
    methods.push({ id: "card", label: "Credit / Debit Card", description: "Secure online payment." });
  return methods;
}
