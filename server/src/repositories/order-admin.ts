import { OrderModel } from "../models/order.ts";
import { ProductModel } from "../models/product.ts";
import type { PublicOrderSummary } from "./order.ts";

export const ALLOWED_FULFILMENT_STATUSES = [
  "pending",
  "confirmed",
  "processing",
  "dispatched",
  "delivered",
  "cancelled",
] as const;

export const ALLOWED_PAYMENT_STATUSES = [
  "pending",
  "paid",
  "failed",
  "refunded",
] as const;

export type FulfilmentStatus = (typeof ALLOWED_FULFILMENT_STATUSES)[number];
export type PaymentStatus = (typeof ALLOWED_PAYMENT_STATUSES)[number];

export interface ListAdminOrdersOptions {
  page: number;
  limit: number;
  fulfilmentStatus?: FulfilmentStatus;
  q?: string;
}

export interface ListAdminOrdersResult {
  orders: PublicOrderSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: {
    totalOrders: number;
    pendingCount: number;
    completedCount: number;
    totalValueMinor: number;
    currency: string;
  };
}

export interface OrderAdminRepository {
  listAll(options: ListAdminOrdersOptions): Promise<ListAdminOrdersResult>;
  updateStatus(
    orderNumber: string,
    updates: {
      fulfilmentStatus?: FulfilmentStatus;
      paymentStatus?: PaymentStatus;
    },
  ): Promise<PublicOrderSummary | null>;
}

function toOrderSummary(doc: {
  orderNumber: string;
  createdAt?: Date;
  customer: {
    fullName: string;
    phone: string;
    email?: string | null;
    address: string;
    city: string;
    notes?: string | null;
  };
  items: Array<{
    productId: string;
    slug: string;
    name: string;
    variantId?: string | null;
    variantLabel?: string | null;
    imageUrl?: string | null;
    unitPriceMinor: number;
    currency: string;
    quantity: number;
    lineTotalMinor: number;
  }>;
  subtotalMinor: number;
  shippingMinor: number;
  totalMinor: number;
  currency: string;
  paymentMethod: "cod";
  paymentStatus: string;
  fulfilmentStatus: string;
}): PublicOrderSummary {
  return {
    orderNumber: doc.orderNumber,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
    customer: {
      fullName: doc.customer.fullName,
      phone: doc.customer.phone,
      ...(doc.customer.email ? { email: doc.customer.email } : {}),
      address: doc.customer.address,
      city: doc.customer.city,
      ...(doc.customer.notes ? { notes: doc.customer.notes } : {}),
    },
    items: doc.items.map((item) => ({
      productId: item.productId,
      slug: item.slug,
      name: item.name,
      ...(item.variantId ? { variantId: item.variantId } : {}),
      ...(item.variantLabel ? { variantLabel: item.variantLabel } : {}),
      ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
      unitPriceMinor: item.unitPriceMinor,
      currency: item.currency,
      quantity: item.quantity,
      lineTotalMinor: item.lineTotalMinor,
    })),
    subtotalMinor: doc.subtotalMinor,
    shippingMinor: doc.shippingMinor,
    totalMinor: doc.totalMinor,
    currency: doc.currency,
    paymentMethod: doc.paymentMethod,
    paymentStatus: doc.paymentStatus,
    fulfilmentStatus: doc.fulfilmentStatus,
  };
}

export const orderAdminRepository: OrderAdminRepository = {
  async listAll({ page, limit, fulfilmentStatus, q }) {
    const filter: Record<string, unknown> = {};
    if (fulfilmentStatus) {
      filter.fulfilmentStatus = fulfilmentStatus;
    }
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [
        { orderNumber: regex },
        { "customer.fullName": regex },
        { "customer.phone": regex },
        { "customer.city": regex },
      ];
    }

    const skip = (page - 1) * limit;
    const [docs, total, aggSummary] = await Promise.all([
      OrderModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      OrderModel.countDocuments(filter).exec(),
      OrderModel.aggregate<{
        totalOrders: number;
        pendingCount: number;
        completedCount: number;
        totalValueMinor: number;
        currency: string | null;
      }>([
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            pendingCount: {
              $sum: { $cond: [{ $eq: ["$fulfilmentStatus", "pending"] }, 1, 0] },
            },
            completedCount: {
              $sum: { $cond: [{ $eq: ["$fulfilmentStatus", "delivered"] }, 1, 0] },
            },
            totalValueMinor: {
              $sum: {
                $cond: [
                  { $ne: ["$fulfilmentStatus", "cancelled"] },
                  "$totalMinor",
                  0,
                ],
              },
            },
            currency: { $first: "$currency" },
          },
        },
      ]).exec(),
    ]);

    const summaryRow = aggSummary[0];
    const pendingCount = summaryRow?.pendingCount ?? 0;
    const completedCount = summaryRow?.completedCount ?? 0;
    const totalValueMinor = summaryRow?.totalValueMinor ?? 0;

    return {
      orders: docs.map(toOrderSummary),
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
      summary: {
        totalOrders: summaryRow?.totalOrders ?? 0,
        pendingCount,
        completedCount,
        totalValueMinor,
        currency: summaryRow?.currency ?? "PKR",
      },
    };
  },

  async updateStatus(orderNumber, updates) {
    const normalizedOrderNumber = orderNumber.trim().toUpperCase();
    const existing = await OrderModel.findOne({
      orderNumber: normalizedOrderNumber,
    }).exec();
    if (!existing) return null;

    const wasCancelled = existing.fulfilmentStatus === "cancelled";
    const willCancel = updates.fulfilmentStatus === "cancelled";

    const setFields: Record<string, string> = {};
    if (updates.fulfilmentStatus) {
      setFields.fulfilmentStatus = updates.fulfilmentStatus;
    }
    if (updates.paymentStatus) {
      setFields.paymentStatus = updates.paymentStatus;
    }

    const updated = await OrderModel.findOneAndUpdate(
      { orderNumber: normalizedOrderNumber },
      { $set: setFields },
      { new: true },
    ).exec();

    if (updated && !wasCancelled && willCancel) {
      for (const item of existing.items) {
        await ProductModel.updateOne(
          { slug: item.slug, stockQuantity: { $gte: 0 } },
          { $inc: { stockQuantity: item.quantity } },
        ).exec();
      }
    }

    return updated ? toOrderSummary(updated) : null;
  },
};
