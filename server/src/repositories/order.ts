import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { OrderModel } from "../models/order.ts";
import { ProductModel } from "../models/product.ts";
import { couponRepository } from "./coupon.ts";

export interface CreateOrderItemInput {
  slug: string;
  variantId?: string;
  quantity: number;
}

export interface CreateOrderInput {
  customerUserId?: string;
  customer: {
    fullName: string;
    phone: string;
    email?: string;
    address: string;
    city: string;
    notes?: string;
  };
  items: CreateOrderItemInput[];
  couponCode?: string;
}

export interface PublicOrderSummary {
  orderNumber: string;
  createdAt: string;
  customer: {
    fullName: string;
    phone: string;
    email?: string;
    address: string;
    city: string;
    notes?: string;
  };
  items: Array<{
    productId: string;
    slug: string;
    name: string;
    variantId?: string;
    variantLabel?: string;
    imageUrl?: string;
    unitPriceMinor: number;
    currency: string;
    quantity: number;
    lineTotalMinor: number;
  }>;
  subtotalMinor: number;
  discountMinor?: number;
  couponCode?: string | null;
  shippingMinor: number;
  totalMinor: number;
  currency: string;
  paymentMethod: "cod";
  paymentStatus: string;
  fulfilmentStatus: string;
}

export type CreateOrderResult =
  | { ok: true; order: PublicOrderSummary; viewToken: string }
  | { ok: false; status: number; code: string; message: string };

export interface OrderAccessCheck {
  userId?: string;
  viewToken?: string;
}

export interface OrderRepository {
  createOrder(input: CreateOrderInput): Promise<CreateOrderResult>;
  findAuthorizedOrder(
    orderNumber: string,
    access: OrderAccessCheck,
  ): Promise<PublicOrderSummary | null>;
  findByCustomerUserId(userId: string): Promise<PublicOrderSummary[]>;
}

export function hashOrderViewToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function generateOrderNumber() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return `PLW-${y}${m}${d}-${suffix}`;
}

function toPublicOrderSummary(doc: {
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
  discountMinor?: number;
  couponCode?: string | null;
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
    ...(typeof doc.discountMinor === "number" && doc.discountMinor > 0
      ? { discountMinor: doc.discountMinor }
      : {}),
    ...(doc.couponCode ? { couponCode: doc.couponCode } : {}),
    shippingMinor: doc.shippingMinor,
    totalMinor: doc.totalMinor,
    currency: doc.currency,
    paymentMethod: doc.paymentMethod,
    paymentStatus: doc.paymentStatus,
    fulfilmentStatus: doc.fulfilmentStatus,
  };
}

export const orderRepository: OrderRepository = {
  async createOrder(input) {
    const slugs = [...new Set(input.items.map((item) => item.slug))];
    const products = await ProductModel.find({
      slug: { $in: slugs },
      status: "active",
    }).exec();

    const productBySlug = new Map(products.map((p) => [p.slug, p]));
    const totalRequestedBySlug = new Map<string, number>();

    for (const item of input.items) {
      totalRequestedBySlug.set(
        item.slug,
        (totalRequestedBySlug.get(item.slug) ?? 0) + item.quantity,
      );
    }

    const orderItems: PublicOrderSummary["items"] = [];
    let subtotalMinor = 0;
    let currency = "PKR";

    for (const item of input.items) {
      const product = productBySlug.get(item.slug);
      if (!product) {
        return {
          ok: false,
          status: 400,
          code: "PRODUCT_UNAVAILABLE",
          message: `Product "${item.slug}" is no longer available.`,
        };
      }

      const isComplete = product.detailsStatus === "complete";
      const baseMoney = product.salePrice ?? product.price;
      if (!isComplete || !baseMoney) {
        return {
          ok: false,
          status: 400,
          code: "PRODUCT_NOT_PURCHASABLE",
          message: `"${product.name}" is not available for purchase yet.`,
        };
      }

      let selectedVariant = undefined;
      if (item.variantId) {
        selectedVariant = product.variants?.find(
          (variant) => variant.id === item.variantId,
        );
        if (!selectedVariant) {
          return {
            ok: false,
            status: 400,
            code: "INVALID_VARIANT",
            message: `Selected option for "${product.name}" is no longer available.`,
          };
        }
      }

      const effectiveMoney =
        selectedVariant?.salePrice ?? selectedVariant?.price ?? baseMoney;
      currency = effectiveMoney.currency;

      const requestedForProduct = totalRequestedBySlug.get(item.slug) ?? item.quantity;
      if (
        typeof product.stockQuantity === "number" &&
        product.stockQuantity < requestedForProduct
      ) {
        return {
          ok: false,
          status: 409,
          code: "INSUFFICIENT_STOCK",
          message:
            product.stockQuantity === 0
              ? `"${product.name}" is currently out of stock.`
              : `Only ${product.stockQuantity} unit(s) of "${product.name}" are available.`,
        };
      }

      const lineTotalMinor = effectiveMoney.amountMinor * item.quantity;
      subtotalMinor += lineTotalMinor;

      const variantLabel = selectedVariant?.options
        ?.map((opt) => `${opt.name}: ${opt.value}`)
        .join(" · ");

      orderItems.push({
        productId: String(product._id),
        slug: product.slug,
        name: product.name,
        ...(selectedVariant ? { variantId: selectedVariant.id } : {}),
        ...(variantLabel ? { variantLabel } : {}),
        ...(selectedVariant?.images?.[0]?.url ?? product.images?.[0]?.url
          ? {
              imageUrl:
                selectedVariant?.images?.[0]?.url ?? product.images?.[0]?.url,
            }
          : {}),
        unitPriceMinor: effectiveMoney.amountMinor,
        currency: effectiveMoney.currency,
        quantity: item.quantity,
        lineTotalMinor,
      });
    }

    // Decrement tracked stock safely before creating the order
    const decremented: Array<{ slug: string; quantity: number }> = [];
    for (const [slug, qty] of totalRequestedBySlug.entries()) {
      const product = productBySlug.get(slug);
      if (typeof product?.stockQuantity === "number") {
        const updated = await ProductModel.findOneAndUpdate(
          { slug, status: "active", stockQuantity: { $gte: qty } },
          { $inc: { stockQuantity: -qty } },
          { new: true },
        ).exec();

        if (!updated) {
          for (const rollback of decremented) {
            await ProductModel.updateOne(
              { slug: rollback.slug },
              { $inc: { stockQuantity: rollback.quantity } },
            ).exec();
          }
          return {
            ok: false,
            status: 409,
            code: "INSUFFICIENT_STOCK",
            message: `"${product.name}" does not have enough stock remaining.`,
          };
        }
        decremented.push({ slug, quantity: qty });
      }
    }

    let discountMinor = 0;
    let appliedCouponCode: string | undefined;
    if (input.couponCode) {
      const couponResult = await couponRepository.validateForSubtotal(
        input.couponCode,
        subtotalMinor,
      );
      if (!couponResult.ok) {
        return {
          ok: false,
          status: 400,
          code: "INVALID_COUPON",
          message: couponResult.message,
        };
      }
      discountMinor = couponResult.discountMinor;
      appliedCouponCode = couponResult.code;
    }

    const shippingMinor = 0;
    const totalMinor = Math.max(0, subtotalMinor - discountMinor + shippingMinor);
    const viewToken = randomBytes(32).toString("base64url");
    const viewTokenHash = hashOrderViewToken(viewToken);

    const created = await OrderModel.create({
      orderNumber: generateOrderNumber(),
      viewTokenHash,
      ...(input.customerUserId ? { customerUserId: input.customerUserId } : {}),
      customer: input.customer,
      items: orderItems,
      subtotalMinor,
      discountMinor,
      ...(appliedCouponCode ? { couponCode: appliedCouponCode } : {}),
      shippingMinor,
      totalMinor,
      currency,
      paymentMethod: "cod",
      paymentStatus: "pending",
      fulfilmentStatus: "pending",
    });

    if (appliedCouponCode) {
      await couponRepository.incrementUsage(appliedCouponCode);
    }

    return {
      ok: true,
      order: toPublicOrderSummary(created),
      viewToken,
    };
  },

  async findAuthorizedOrder(orderNumber, access) {
    const doc = await OrderModel.findOne({
      orderNumber: orderNumber.trim().toUpperCase(),
    }).exec();
    if (!doc) return null;

    if (access.userId && doc.customerUserId && access.userId === doc.customerUserId) {
      return toPublicOrderSummary(doc);
    }

    if (access.viewToken && doc.viewTokenHash) {
      const providedHash = Buffer.from(hashOrderViewToken(access.viewToken));
      const expectedHash = Buffer.from(doc.viewTokenHash);
      if (
        providedHash.length === expectedHash.length &&
        timingSafeEqual(providedHash, expectedHash)
      ) {
        return toPublicOrderSummary(doc);
      }
    }

    return null;
  },

  async findByCustomerUserId(userId) {
    const normalized = userId.trim();
    if (!normalized) return [];
    const docs = await OrderModel.find({ customerUserId: normalized })
      .sort({ createdAt: -1 })
      .limit(50)
      .exec();
    return docs.map(toPublicOrderSummary);
  },
};
