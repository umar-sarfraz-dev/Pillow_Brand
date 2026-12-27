import mongoose, { Schema, type InferSchemaType } from "mongoose";

const ORDER_NUMBER_PATTERN = /^PLW-\d{8}-[A-Z0-9]{6}$/;

const orderItemSchema = new Schema(
  {
    productId: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    variantId: { type: String, trim: true, default: undefined },
    variantLabel: { type: String, trim: true, default: undefined },
    imageUrl: { type: String, trim: true, default: undefined },
    unitPriceMinor: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: "Unit price must be an integer minor-unit amount.",
      },
    },
    currency: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: /^[A-Z]{3}$/,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      max: 99,
      validate: {
        validator: Number.isSafeInteger,
        message: "Quantity must be a positive integer.",
      },
    },
    lineTotalMinor: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: "Line total must be an integer minor-unit amount.",
      },
    },
  },
  { _id: false, strict: "throw" },
);

const orderCustomerSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254, default: undefined },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    notes: { type: String, trim: true, maxlength: 500, default: undefined },
  },
  { _id: false, strict: "throw" },
);

const orderSchema = new Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: ORDER_NUMBER_PATTERN,
    },
    viewTokenHash: { type: String, trim: true, default: undefined },
    customerUserId: { type: String, trim: true, default: undefined },
    customer: { type: orderCustomerSchema, required: true },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (value: unknown[]) => Array.isArray(value) && value.length > 0,
        message: "Order must include at least one item.",
      },
    },
    subtotalMinor: { type: Number, required: true, min: 0 },
    discountMinor: { type: Number, required: true, min: 0, default: 0 },
    couponCode: { type: String, trim: true, uppercase: true, default: undefined },
    shippingMinor: { type: Number, required: true, min: 0, default: 0 },
    totalMinor: { type: Number, required: true, min: 0 },
    currency: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: /^[A-Z]{3}$/,
      default: "PKR",
    },
    paymentMethod: {
      type: String,
      enum: ["cod"],
      required: true,
      default: "cod",
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      required: true,
      default: "pending",
    },
    fulfilmentStatus: {
      type: String,
      enum: [
        "pending",
        "confirmed",
        "processing",
        "dispatched",
        "delivered",
        "cancelled",
      ],
      required: true,
      default: "pending",
    },
  },
  {
    timestamps: true,
    strict: "throw",
  },
);

orderSchema.index({ orderNumber: 1 }, { unique: true });
orderSchema.index({ customerUserId: 1, createdAt: -1 });
orderSchema.index({ "customer.email": 1, createdAt: -1 });
orderSchema.index({ fulfilmentStatus: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });

export type OrderDocument = InferSchemaType<typeof orderSchema>;

export const OrderModel =
  (mongoose.models.Order as mongoose.Model<OrderDocument> | undefined) ??
  mongoose.model<OrderDocument>("Order", orderSchema);
