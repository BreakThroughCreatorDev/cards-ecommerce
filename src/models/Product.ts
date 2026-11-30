import { Schema, model, models, type Model } from "mongoose";

const ChoiceSchema = new Schema(
  {
    label: { type: String, required: true },
    value: { type: String, required: true },
    priceModifier: { type: Number, default: 0 },
    modifierType: { type: String, enum: ["per_unit", "flat", "percent"], default: "per_unit" },
    swatch: { type: String, default: "" },
  },
  { _id: false }
);

const OptionGroupSchema = new Schema(
  {
    key: { type: String, required: true },
    name: { type: String, required: true },
    type: { type: String, enum: ["select", "color", "radio"], default: "select" },
    required: { type: Boolean, default: true },
    choices: { type: [ChoiceSchema], default: [] },
  },
  { _id: false }
);

const ProductSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    sku: { type: String, default: "" },
    category: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    // The category itself plus all of its ancestors — lets any level list the product.
    categoryPath: [{ type: Schema.Types.ObjectId, ref: "Category", index: true }],
    images: { type: [String], default: [] },
    shortDescription: { type: String, default: "" },
    description: { type: String, default: "" },
    specifications: {
      type: [new Schema({ label: String, value: String }, { _id: false })],
      default: [],
    },
    faqs: {
      type: [new Schema({ question: String, answer: String }, { _id: false })],
      default: [],
    },
    options: { type: [OptionGroupSchema], default: [] },
    pricing: {
      basePrice: { type: Number, required: true, min: 0 },
      minQuantity: { type: Number, default: 1, min: 1 },
      quantityStep: { type: Number, default: 1, min: 1 },
      quantityPresets: { type: [Number], default: [] },
      quantityTiers: {
        type: [new Schema({ minQty: Number, discountPercent: Number }, { _id: false })],
        default: [],
      },
      setupFee: { type: Number, default: 0 },
      designFee: { type: Number, default: 0 },
      discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    },
    deliveryTime: {
      minDays: { type: Number, default: 2 },
      maxDays: { type: Number, default: 4 },
    },
    allowUpload: { type: Boolean, default: true },
    allowDesignRequest: { type: Boolean, default: true },
    designOnline: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    inStock: { type: Boolean, default: true },
    tags: { type: [String], default: [] },
    rating: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
    popularity: { type: Number, default: 0 },
    // Denormalised "from" price for fast sorting/filtering on listing pages.
    startingPrice: { type: Number, default: 0, index: true },
  },
  { timestamps: true }
);

ProductSchema.index({ name: "text", shortDescription: "text", tags: "text" });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Product: Model<any> = models.Product || model("Product", ProductSchema);
