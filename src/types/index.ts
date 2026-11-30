// Shared types used by both the storefront and the admin portal.

export type ModifierType = "per_unit" | "flat" | "percent";

export interface OptionChoice {
  label: string;
  value: string;
  /** Amount added according to modifierType. */
  priceModifier: number;
  modifierType: ModifierType;
  /** Optional swatch colour for colour pickers. */
  swatch?: string;
}

export interface OptionGroup {
  key: string; // e.g. "size", "material", "finish", "printType"
  name: string; // display name
  type: "select" | "color" | "radio";
  required: boolean;
  choices: OptionChoice[];
}

export interface QuantityTier {
  minQty: number;
  /** Percentage discount on the unit price from this quantity upward. */
  discountPercent: number;
}

export interface ProductPricing {
  basePrice: number; // unit price before options
  minQuantity: number;
  quantityStep: number;
  quantityPresets: number[];
  quantityTiers: QuantityTier[];
  setupFee: number; // flat, once per line
  designFee: number; // charged when the customer requests a design
  discountPercent: number; // product-wide sale discount
}

export interface Specification {
  label: string;
  value: string;
}

export interface Faq {
  question: string;
  answer: string;
}

export interface CategoryDTO {
  _id: string;
  name: string;
  shortName?: string;
  tagline?: string;
  slug: string;
  description?: string;
  image?: string;
  icon?: string;
  color?: string;
  parent: string | null;
  order: number;
  isActive: boolean;
  showInMenu?: boolean;
  path?: string; // full URL path e.g. /corporate-gifts/photo-products
  children?: CategoryDTO[];
  productCount?: number;
}

export interface ProductDTO {
  _id: string;
  name: string;
  slug: string;
  sku?: string;
  category: string;
  categoryPath: string[];
  images: string[];
  shortDescription: string;
  description: string;
  specifications: Specification[];
  faqs: Faq[];
  options: OptionGroup[];
  pricing: ProductPricing;
  deliveryTime: { minDays: number; maxDays: number };
  allowUpload: boolean;
  allowDesignRequest: boolean;
  designOnline: boolean;
  isFeatured: boolean;
  isActive: boolean;
  inStock: boolean;
  tags: string[];
  rating: number;
  reviewCount: number;
  popularity: number;
  startingPrice?: number;
  createdAt?: string;
  categoryInfo?: { name: string; slug: string; path: string; icon: string; color: string };
}

export interface PriceBreakdown {
  quantity: number;
  baseUnit: number;
  optionsUnit: number; // per-unit option additions (after percent mods)
  unitBeforeDiscount: number;
  tierDiscountPercent: number;
  saleDiscountPercent: number;
  unitPrice: number;
  flatFees: number; // setup + flat option fees + design fee
  total: number;
  belowMinimum: boolean;
}

export interface UploadedFileRef {
  fileId: string;
  name: string;
  url: string;
  mimeType: string;
  size: number;
}

export interface CartItem {
  id: string; // client line id
  productId: string;
  slug: string;
  name: string;
  image?: string;
  quantity: number;
  selections: Record<string, string>; // option key -> choice value
  selectionLabels: Record<string, string>; // option name -> choice label
  design?: UploadedFileRef | null;
  designRequested: boolean;
  notes?: string;
  unitPrice: number;
  total: number;
}

/** Intro card of the homepage "Featured Products" strip (Admin → Website Content → Featured strip). */
export interface FeaturedStripHeader {
  enabled: boolean;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaLink: string;
}

/** A tile as stored in the FeaturedItem collection. Empty fields fall back to the linked product. */
export interface FeaturedItemDTO {
  _id: string;
  product: string | null;
  title: string;
  subtitle: string;
  image: string;
  badge: string;
  price: number | null;
  unitLabel: string;
  link: string;
  order: number;
  isActive: boolean;
}

/** The bits of a product a featured tile can fall back to. */
export interface FeaturedProductRef {
  _id: string;
  name: string;
  slug: string;
  image: string;
  startingPrice: number;
  minQuantity: number;
  optionsLabel: string;
  categoryName: string;
  icon: string;
  color: string;
}

/** A fully-resolved tile, ready to render. */
export interface FeaturedTile {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  badge: string;
  price: number | null;
  unit: string;
  href: string;
  icon: string;
  color: string;
}

export interface SiteSettingsDTO {
  siteName: string;
  tagline: string;
  logoUrl?: string;
  currency: string;
  announcement: string;
  topLinks: { label: string; href: string }[];
  contact: {
    email: string;
    phone: string;
    whatsapp: string;
    address: string;
    hours: string;
    mapUrl?: string;
  };
  social: { label: string; url: string }[];
  company: { legalName: string; trn: string; about: string; founded?: string };
  shipping: {
    standardCharge: number;
    expressCharge: number;
    freeThreshold: number;
    standardDays: string;
    expressDays: string;
  };
  tax: { label: string; rate: number; inclusive: boolean };
  payment: {
    codEnabled: boolean;
    bankTransferEnabled: boolean;
    bankDetails: string;
    cardEnabled: boolean;
  };
  howItWorks: { title: string; description: string; icon: string }[];
  promoCard: { title: string; subtitle: string; href: string; enabled: boolean };
  quickOrderEnabled: boolean;
  featuredStrip: FeaturedStripHeader;
  seo: { title: string; description: string };
}

export type EnquiryStatus = "new" | "in_progress" | "quoted" | "closed";
export type EnquiryType = "bulk" | "contact" | "design_service";
