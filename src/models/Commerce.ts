import { Schema, model, models, type Model } from "mongoose";

/* eslint-disable @typescript-eslint/no-explicit-any */

// ---------- Uploaded files (customer designs, enquiry attachments, admin images) ----------
const UploadedFileSchema = new Schema(
  {
    kind: {
      type: String,
      enum: ["design", "attachment", "product_image", "content"],
      required: true,
      index: true,
    },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true, unique: true }, // random, unguessable
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    product: { type: Schema.Types.ObjectId, ref: "Product", default: null },
    productName: { type: String, default: "" },
    customerName: { type: String, default: "" },
    customerEmail: { type: String, default: "" },
    order: { type: Schema.Types.ObjectId, ref: "Order", default: null },
    orderNumber: { type: String, default: "" },
    status: {
      type: String,
      enum: ["new", "reviewed", "approved", "needs_changes"],
      default: "new",
    },
    adminNote: { type: String, default: "" },
  },
  { timestamps: true }
);
export const UploadedFile: Model<any> =
  models.UploadedFile || model("UploadedFile", UploadedFileSchema);

// ---------- Bulk / contact / design-service enquiries ----------
const EnquirySchema = new Schema(
  {
    type: {
      type: String,
      enum: ["bulk", "contact", "design_service"],
      default: "bulk",
      index: true,
    },
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, default: "" },
    company: { type: String, default: "" },
    productInterest: { type: String, default: "" },
    quantity: { type: String, default: "" },
    budget: { type: String, default: "" },
    deadline: { type: String, default: "" },
    subject: { type: String, default: "" },
    message: { type: String, required: true },
    attachments: [{ type: Schema.Types.ObjectId, ref: "UploadedFile" }],
    status: {
      type: String,
      enum: ["new", "in_progress", "quoted", "closed"],
      default: "new",
      index: true,
    },
    adminNotes: { type: String, default: "" },
    quotedAmount: { type: Number, default: null },
  },
  { timestamps: true }
);
export const Enquiry: Model<any> = models.Enquiry || model("Enquiry", EnquirySchema);

// ---------- Customers (created/updated at checkout) ----------
const AddressSchema = new Schema(
  {
    line1: String,
    line2: String,
    city: String,
    emirate: String,
    country: { type: String, default: "United Arab Emirates" },
    postalCode: String,
  },
  { _id: false }
);
const CustomerSchema = new Schema(
  {
    name: { type: String, required: true },
    // A customer is one email + phone pair, so people sharing an email (e.g. a company inbox)
    // with different phone numbers stay separate and never overwrite each other's details.
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: "" },
    phoneKey: { type: String, default: "" },
    company: { type: String, default: "" },
    addresses: { type: [AddressSchema], default: [] },
    orderCount: { type: Number, default: 0 },
    lastOrderAt: { type: Date, default: null },
  },
  { timestamps: true }
);
CustomerSchema.index({ email: 1, phoneKey: 1 }, { unique: true });
/** Digits only, so "+968 9000 0000" and "96890000000" are the same phone. */
export const phoneKeyOf = (phone: string | undefined | null) => (phone ?? "").replace(/\D/g, "");
export const Customer: Model<any> = models.Customer || model("Customer", CustomerSchema);

// ---------- Orders ----------
/**
 * Orders are recorded at checkout so the customer receives a confirmation.
 * Admin-side order management (status workflow, fulfilment, refunds) is intentionally
 * out of scope for this phase. The schema already carries `status` and `payment` so the
 * module can be added later without a migration.
 */
const OrderItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product" },
    name: String,
    slug: String,
    image: String,
    quantity: Number,
    selections: { type: Map, of: String },
    selectionLabels: { type: Map, of: String },
    design: { type: Schema.Types.ObjectId, ref: "UploadedFile", default: null },
    designRequested: Boolean,
    notes: String,
    unitPrice: Number,
    flatFees: Number,
    total: Number,
  },
  { _id: false }
);
const OrderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
    contact: { name: String, email: String, phone: String, company: String },
    shippingAddress: AddressSchema,
    items: [OrderItemSchema],
    shippingMethod: { type: String, enum: ["standard", "express"], default: "standard" },
    subtotal: Number,
    shipping: Number,
    tax: Number,
    total: Number,
    currency: String,
    notes: String,
    payment: {
      method: { type: String, enum: ["cod", "bank_transfer", "card"], required: true },
      status: {
        type: String,
        enum: ["pending", "paid", "failed", "refunded"],
        default: "pending",
      },
      reference: String,
    },
    status: { type: String, default: "placed" },
    confirmationToken: { type: String, required: true },
  },
  { timestamps: true }
);
export const Order: Model<any> = models.Order || model("Order", OrderSchema);

// ---------- Admin users ----------
const AdminUserSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["owner", "admin", "editor"], default: "admin" },
    lastLoginAt: { type: Date, default: null },
    failedLogins: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
  },
  { timestamps: true }
);
export const AdminUser: Model<any> = models.AdminUser || model("AdminUser", AdminUserSchema);
