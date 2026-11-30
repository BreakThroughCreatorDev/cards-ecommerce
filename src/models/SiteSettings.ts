import { Schema, model, models, type Model } from "mongoose";

// Singleton document holding all editable business information and configuration.
const SiteSettingsSchema = new Schema(
  {
    key: { type: String, default: "main", unique: true },
    siteName: { type: String, default: "Breakthrough" },
    tagline: String,
    logoUrl: String,
    currency: { type: String, default: "AED" },
    announcement: String,
    topLinks: [{ _id: false, label: String, href: String }],
    contact: {
      email: String,
      phone: String,
      whatsapp: String,
      address: String,
      hours: String,
      mapUrl: String,
    },
    social: [{ _id: false, label: String, url: String }],
    company: { legalName: String, trn: String, about: String, founded: String },
    shipping: {
      standardCharge: { type: Number, default: 0 },
      expressCharge: { type: Number, default: 0 },
      freeThreshold: { type: Number, default: 0 },
      standardDays: String,
      expressDays: String,
    },
    tax: {
      label: { type: String, default: "VAT" },
      rate: { type: Number, default: 0 },
      inclusive: { type: Boolean, default: false },
    },
    payment: {
      codEnabled: { type: Boolean, default: true },
      bankTransferEnabled: { type: Boolean, default: true },
      bankDetails: String,
      cardEnabled: { type: Boolean, default: false },
    },
    howItWorks: [{ _id: false, title: String, description: String, icon: String }],
    promoCard: { title: String, subtitle: String, href: String, enabled: Boolean },
    quickOrderEnabled: { type: Boolean, default: true },
    featuredStrip: { enabled: Boolean, title: String, subtitle: String, ctaLabel: String, ctaLink: String },
    seo: { title: String, description: String },
  },
  { timestamps: true }
);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SiteSettings: Model<any> =
  models.SiteSettings || model("SiteSettings", SiteSettingsSchema);
