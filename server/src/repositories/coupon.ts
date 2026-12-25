import { isValidObjectId } from "mongoose";
import { CouponModel } from "../models/coupon.ts";

export interface AdminCouponRecord {
  id: string;
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderMinor: number;
  maxUses?: number;
  usedCount: number;
  expiresAt?: string;
  active: boolean;
}

export interface CreateCouponInput {
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderMinor: number;
  maxUses?: number;
  expiresAt?: Date;
  active: boolean;
}

export type CouponValidationResult =
  | {
      ok: true;
      code: string;
      discountType: "percentage" | "fixed";
      discountValue: number;
      discountMinor: number;
    }
  | { ok: false; message: string };

export interface CouponRepository {
  listAll(): Promise<AdminCouponRecord[]>;
  create(
    input: CreateCouponInput,
  ): Promise<
    | { ok: true; coupon: AdminCouponRecord }
    | { ok: false; status: number; code: string; message: string }
  >;
  setActive(id: string, active: boolean): Promise<AdminCouponRecord | null>;
  deleteById(id: string): Promise<boolean>;
  validateForSubtotal(
    code: string,
    subtotalMinor: number,
  ): Promise<CouponValidationResult>;
  incrementUsage(code: string): Promise<void>;
}

function toAdminCoupon(doc: {
  _id: unknown;
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderMinor: number;
  maxUses?: number | null;
  usedCount: number;
  expiresAt?: Date | null;
  active: boolean;
}): AdminCouponRecord {
  return {
    id: String(doc._id),
    code: doc.code,
    discountType: doc.discountType,
    discountValue: doc.discountValue,
    minOrderMinor: doc.minOrderMinor,
    ...(typeof doc.maxUses === "number" ? { maxUses: doc.maxUses } : {}),
    usedCount: doc.usedCount,
    ...(doc.expiresAt ? { expiresAt: doc.expiresAt.toISOString() } : {}),
    active: doc.active,
  };
}

export function calculateDiscountMinor(
  discountType: "percentage" | "fixed",
  discountValue: number,
  subtotalMinor: number,
) {
  if (subtotalMinor <= 0) return 0;
  const raw =
    discountType === "percentage"
      ? Math.round((subtotalMinor * discountValue) / 100)
      : discountValue;
  return Math.max(0, Math.min(subtotalMinor, raw));
}

export const couponRepository: CouponRepository = {
  async listAll() {
    const docs = await CouponModel.find({}).sort({ createdAt: -1 }).exec();
    return docs.map(toAdminCoupon);
  },

  async create(input) {
    const existing = await CouponModel.findOne({ code: input.code }).exec();
    if (existing) {
      return {
        ok: false,
        status: 409,
        code: "COUPON_EXISTS",
        message: `Coupon "${input.code}" already exists.`,
      };
    }

    const created = await CouponModel.create(input);
    return { ok: true, coupon: toAdminCoupon(created) };
  },

  async setActive(id, active) {
    if (!isValidObjectId(id)) return null;
    const updated = await CouponModel.findByIdAndUpdate(
      id,
      { $set: { active } },
      { new: true },
    ).exec();
    return updated ? toAdminCoupon(updated) : null;
  },

  async deleteById(id) {
    if (!isValidObjectId(id)) return false;
    const res = await CouponModel.deleteOne({ _id: id }).exec();
    return res.deletedCount > 0;
  },

  async validateForSubtotal(code, subtotalMinor) {
    const normalized = code.trim().toUpperCase();
    const coupon = await CouponModel.findOne({ code: normalized }).exec();
    if (!coupon || !coupon.active) {
      return { ok: false, message: "This promo code is invalid or inactive." };
    }
    if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
      return { ok: false, message: "This promo code has expired." };
    }
    if (
      typeof coupon.maxUses === "number" &&
      coupon.usedCount >= coupon.maxUses
    ) {
      return { ok: false, message: "This promo code has reached its usage limit." };
    }
    if (subtotalMinor < coupon.minOrderMinor) {
      return {
        ok: false,
        message: `Minimum order of PKR ${(coupon.minOrderMinor / 100).toLocaleString()} is required for this code.`,
      };
    }

    const discountMinor = calculateDiscountMinor(
      coupon.discountType,
      coupon.discountValue,
      subtotalMinor,
    );

    return {
      ok: true,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      discountMinor,
    };
  },

  async incrementUsage(code) {
    await CouponModel.updateOne(
      { code: code.trim().toUpperCase() },
      { $inc: { usedCount: 1 } },
    ).exec();
  },
};
