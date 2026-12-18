// Zod schemas shared by client forms (React Hook Form) and server Route Handlers.
import { z } from "zod";

const str = (max = 500) => z.string().trim().max(max);
const reqStr = (label: string, max = 200) => z.string().trim().min(1, `${label} is required`).max(max);
const money = z.coerce.number().min(0).max(1_000_000);
// Record ids are UUIDs. Ids from before the move to PostgreSQL (24-hex, e.g. in a shopper's saved
// cart) are converted to their migrated UUID (same rule as normalizeId in src/lib/db.ts, which isn't
// imported here because this file also runs in the browser).
const objectId = z
  .string()
  .trim()
  .transform((v) => {
    if (!/^[a-f\d]{24}$/i.test(v)) return v.toLowerCase();
    const h = v.toLowerCase();
    return `00000000-${h.slice(0, 4)}-${h.slice(4, 8)}-${h.slice(8, 12)}-${h.slice(12)}`;
  })
  .pipe(z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, "Invalid id"));
const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes");
// Internal links or http(s) URLs only — never javascript: etc.
const link = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || v.startsWith("/") || /^https?:\/\//i.test(v), "Must start with / or http(s)://");

// ---------------- Auth ----------------
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Password is required").max(200),
});

export const adminProfileSchema = z
  .object({
    name: reqStr("Name", 100),
    email: z.string().trim().toLowerCase().email(),
    currentPassword: z.string().max(200).optional().or(z.literal("")),
    newPassword: z
      .string()
      .max(200)
      .refine((v) => v === "" || v.length >= 8, "New password must be at least 8 characters")
      .optional()
      .or(z.literal("")),
  })
  .refine((d) => !d.newPassword || !!d.currentPassword, {
    message: "Enter your current password to set a new one",
    path: ["currentPassword"],
  });

// ---------------- Catalog ----------------
export const categorySchema = z.object({
  name: reqStr("Name", 100),
  shortName: str(40).default(""),
  tagline: str(80).default(""),
  slug,
  description: str(2000).default(""),
  image: link.default(""),
  icon: str(16).default(""),
  color: z.string().trim().regex(/^#[0-9a-f]{6}$/i, "Use a hex colour like #e8f0fe").default("#e8f0fe"),
  parent: objectId.nullable().default(null),
  order: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
  showInMenu: z.boolean().default(true),
});
export type CategoryInput = z.infer<typeof categorySchema>;

const choiceSchema = z.object({
  label: reqStr("Choice label", 100),
  value: reqStr("Choice value", 100),
  priceModifier: z.coerce.number().min(-100000).max(100000).default(0),
  modifierType: z.enum(["per_unit", "flat", "percent"]).default("per_unit"),
  swatch: str(20).optional().default(""),
});

export const optionGroupSchema = z.object({
  key: z.string().trim().regex(/^[a-zA-Z][a-zA-Z0-9_]*$/, "Key: letters/numbers/underscore"),
  name: reqStr("Option name", 60),
  type: z.enum(["select", "color", "radio"]).default("select"),
  required: z.boolean().default(true),
  choices: z.array(choiceSchema).min(1, "Add at least one choice"),
});

export const pricingSchema = z.object({
  basePrice: money,
  minQuantity: z.coerce.number().int().min(1).default(1),
  quantityStep: z.coerce.number().int().min(1).default(1),
  quantityPresets: z.array(z.coerce.number().int().min(1)).default([]),
  quantityTiers: z
    .array(
      z.object({
        minQty: z.coerce.number().int().min(1),
        discountPercent: z.coerce.number().min(0).max(90),
      })
    )
    .default([]),
  setupFee: money.default(0),
  designFee: money.default(0),
  discountPercent: z.coerce.number().min(0).max(90).default(0),
});

export const productSchema = z.object({
  name: reqStr("Name", 150),
  slug,
  sku: str(60).default(""),
  category: objectId,
  images: z.array(link).max(12).default([]),
  shortDescription: str(300).default(""),
  description: str(10000).default(""),
  specifications: z.array(z.object({ label: reqStr("Label", 80), value: reqStr("Value", 300) })).default([]),
  faqs: z.array(z.object({ question: reqStr("Question", 300), answer: reqStr("Answer", 2000) })).default([]),
  options: z
    .array(optionGroupSchema)
    .default([])
    .refine((g) => new Set(g.map((x) => x.key)).size === g.length, "Option keys must be unique"),
  pricing: pricingSchema,
  deliveryTime: z
    .object({
      minDays: z.coerce.number().int().min(0).max(120),
      maxDays: z.coerce.number().int().min(0).max(120),
    })
    .refine((d) => d.maxDays >= d.minDays, "Max days must be ≥ min days"),
  allowUpload: z.boolean().default(true),
  allowDesignRequest: z.boolean().default(true),
  designOnline: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  inStock: z.boolean().default(true),
  tags: z.array(str(40)).default([]),
});
export type ProductInput = z.infer<typeof productSchema>;

// ---------------- Content ----------------
export const bannerSchema = z.object({
  badge: str(80).default(""),
  title: reqStr("Title", 150),
  subtitle: str(400).default(""),
  ctaLabel: str(40).default(""),
  ctaLink: link.default(""),
  secondaryCtaLabel: str(40).default(""),
  secondaryCtaLink: link.default(""),
  image: link.default(""),
  theme: z.enum(["blue", "orange", "dark", "green", "purple"]).default("blue"),
  illustration: z.enum(["cards", "apparel", "packaging", "signage", "none"]).default("cards"),
  order: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

export const testimonialSchema = z.object({
  name: reqStr("Name", 80),
  role: str(80).default(""),
  company: str(100).default(""),
  quote: reqStr("Quote", 1000),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  avatar: link.default(""),
  order: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

export const promotionSchema = z.object({
  title: reqStr("Title", 120),
  description: str(300).default(""),
  code: str(40).default(""),
  link: link.default(""),
  icon: str(16).default("🏷️"),
  color: z.string().trim().regex(/^#[0-9a-f]{6}$/i).default("#fff4e6"),
  order: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
});

export const faqSchema = z.object({
  question: reqStr("Question", 300),
  answer: reqStr("Answer", 3000),
  group: str(60).default("General"),
  order: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

export const pageSchema = z.object({
  title: reqStr("Title", 150),
  intro: str(600).default(""),
  body: str(50000).default(""),
  seoDescription: str(300).default(""),
});

export const settingsSchema = z.object({
  siteName: reqStr("Site name", 60),
  tagline: str(200).default(""),
  logoUrl: link.default(""),
  currency: z.string().trim().min(1).max(6),
  announcement: str(200).default(""),
  topLinks: z.array(z.object({ label: reqStr("Label", 40), href: link })).default([]),
  contact: z.object({
    email: z.string().trim().email(),
    phone: str(40),
    whatsapp: str(40).default(""),
    address: str(300),
    hours: str(120).default(""),
    mapUrl: link.default(""),
  }),
  social: z.array(z.object({ label: reqStr("Label", 30), url: link })).default([]),
  company: z.object({
    legalName: str(150),
    trn: str(40).default(""),
    about: str(1000).default(""),
    founded: str(10).default(""),
  }),
  shipping: z.object({
    standardCharge: money,
    expressCharge: money,
    freeThreshold: money,
    standardDays: str(40),
    expressDays: str(40),
  }),
  tax: z.object({
    label: str(20),
    rate: z.coerce.number().min(0).max(50),
    inclusive: z.boolean(),
  }),
  payment: z.object({
    codEnabled: z.boolean(),
    bankTransferEnabled: z.boolean(),
    bankDetails: str(1000).default(""),
    cardEnabled: z.boolean(),
  }),
  howItWorks: z
    .array(z.object({ title: reqStr("Step title", 60), description: str(200), icon: str(16) }))
    .max(6),
  promoCard: z.object({
    title: str(60),
    subtitle: str(120),
    href: link,
    enabled: z.boolean(),
  }),
  quickOrderEnabled: z.boolean(),
  featuredStrip: z.lazy(() => featuredStripSchema).optional(),
  seo: z.object({ title: str(120), description: str(300) }),
});
export type SettingsInput = z.infer<typeof settingsSchema>;

// ---------------- Homepage featured strip ----------------
export const featuredStripSchema = z.object({
  enabled: z.boolean().default(true),
  title: reqStr("Title", 60),
  subtitle: str(160).default(""),
  ctaLabel: str(30).default(""),
  ctaLink: link.default(""),
});

const optionalPrice = z.preprocess(
  (v) => (v === "" || v === null || v === undefined || (typeof v === "number" && Number.isNaN(v)) ? null : Number(v)),
  z.number().min(0, "Price can't be negative").max(1_000_000).nullable()
);

export const featuredItemSchema = z
  .object({
    product: z.preprocess((v) => (v === "" || v === undefined ? null : v), objectId.nullable()),
    title: str(80).default(""),
    subtitle: str(80).default(""),
    image: link.default(""),
    badge: str(24).default(""),
    price: optionalPrice.default(null),
    unitLabel: str(24).default(""),
    link: link.default(""),
    order: z.coerce.number().int().default(0),
    isActive: z.boolean().default(true),
  })
  .refine((v) => v.product || v.title, { message: "Pick a product or enter a title", path: ["title"] })
  .refine((v) => v.product || v.link, { message: "Add a link when no product is selected", path: ["link"] });

// ---------------- Customer-facing forms ----------------
export const enquirySchema = z.object({
  type: z.enum(["bulk", "contact", "design_service"]).default("bulk"),
  name: reqStr("Name", 100),
  email: z.string().trim().email("Enter a valid email"),
  phone: str(40).default(""),
  company: str(120).default(""),
  productInterest: str(150).default(""),
  quantity: str(40).default(""),
  budget: str(40).default(""),
  deadline: str(40).default(""),
  subject: str(150).default(""),
  message: reqStr("Message", 5000),
  attachments: z.array(objectId).max(5).default([]),
  // honeypot: real users never fill this
  website: z.string().max(0).optional().or(z.literal("")),
});
export type EnquiryInput = z.infer<typeof enquirySchema>;

export const enquiryUpdateSchema = z.object({
  status: z.enum(["new", "in_progress", "quoted", "closed"]),
  adminNotes: str(5000).default(""),
  quotedAmount: z.coerce.number().min(0).nullable().optional(),
});

export const cartLineSchema = z.object({
  productId: objectId,
  quantity: z.coerce.number().int().min(1).max(1_000_000),
  selections: z.record(z.string().max(100)).default({}),
  designFileId: objectId.nullable().optional(),
  designRequested: z.boolean().default(false),
  notes: str(1000).optional().default(""),
});

export const checkoutSchema = z.object({
  contact: z.object({
    name: reqStr("Full name", 100),
    email: z.string().trim().email("Enter a valid email"),
    phone: z.string().trim().min(7, "Enter a valid phone number").max(30),
    company: str(120).default(""),
  }),
  address: z.object({
    line1: reqStr("Address", 200),
    line2: str(200).default(""),
    city: reqStr("City", 80),
    emirate: reqStr("Emirate / State", 80),
    country: reqStr("Country", 80),
    postalCode: str(20).default(""),
  }),
  shippingMethod: z.enum(["standard", "express"]),
  paymentMethod: z.enum(["cod", "bank_transfer", "card"]),
  notes: str(1000).default(""),
  items: z.array(cartLineSchema).min(1, "Your cart is empty").max(50),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: "Please accept the terms" }) }),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;
