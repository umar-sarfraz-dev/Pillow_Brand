import mongoose, { Schema, type InferSchemaType } from "mongoose";

const COUPON_CODE_PATTERN = /^[A-Z0-9_-]{3,32}$/;

const couponSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: COUPON_CODE_PATTERN,
    },
    discountType: {
      type: String,
      enum: ["percentage", "fixed"],
      required: true,
    },
    discountValue: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: "Discount value must be a positive whole number.",
      },
    },
    minOrderMinor: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    maxUses: {
      type: Number,
      min: 1,
      default: undefined,
    },
    usedCount: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    expiresAt: {
      type: Date,
      default: undefined,
    },
    active: {
      type: Boolean,
      required: true,
      default: true,
    },
  },
  {
    timestamps: true,
    strict: "throw",
  },
);

couponSchema.index({ code: 1 }, { unique: true });

export type CouponDocument = InferSchemaType<typeof couponSchema>;

export const CouponModel =
  (mongoose.models.Coupon as mongoose.Model<CouponDocument> | undefined) ??
  mongoose.model<CouponDocument>("Coupon", couponSchema);
