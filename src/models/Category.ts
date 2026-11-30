import { Schema, model, models, type Model } from "mongoose";

const CategorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    shortName: { type: String, default: "" }, // label used in the main menu
    tagline: { type: String, default: "" }, // short caption on category tiles
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: String, default: "" },
    image: { type: String, default: "" },
    icon: { type: String, default: "" }, // emoji or short glyph
    color: { type: String, default: "#e8f0fe" }, // tile background
    parent: { type: Schema.Types.ObjectId, ref: "Category", default: null },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    showInMenu: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// A slug only needs to be unique among siblings (e.g. "mugs" exists under two parents).
CategorySchema.index({ parent: 1, slug: 1 }, { unique: true });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Category: Model<any> = models.Category || model("Category", CategorySchema);
