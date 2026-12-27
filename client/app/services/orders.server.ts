import { getApiBaseUrl } from "./product-api.server";

export interface OrderSummary {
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
  couponCode?: string;
  shippingMinor: number;
  totalMinor: number;
  currency: string;
  paymentMethod: "cod";
  paymentStatus: string;
  fulfilmentStatus: string;
}

export interface CreateOrderPayload {
  customer: {
    fullName: string;
    phone: string;
    email?: string;
    address: string;
    city: string;
    notes?: string;
  };
  items: Array<{
    slug: string;
    variantId?: string;
    quantity: number;
  }>;
  couponCode?: string;
}

export async function validateCouponOnApi(
  code: string,
  subtotalMinor: number,
  fetchImpl: typeof fetch = fetch,
): Promise<
  | { ok: true; code: string; discountMinor: number }
  | { ok: false; error: string }
> {
  try {
    const response = await fetchImpl(`${getApiBaseUrl()}/api/coupons/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, subtotalMinor }),
    });
    const data = (await response.json().catch(() => null)) as {
      coupon?: { code: string; discountMinor: number };
      error?: { message?: string };
    } | null;

    if (!response.ok || !data?.coupon) {
      return {
        ok: false,
        error: data?.error?.message ?? "Invalid promo code.",
      };
    }

    return {
      ok: true,
      code: data.coupon.code,
      discountMinor: data.coupon.discountMinor,
    };
  } catch {
    return { ok: false, error: "Could not validate promo code right now." };
  }
}

export type CreateOrderApiResult =
  | { ok: true; order: OrderSummary; viewToken?: string }
  | { ok: false; error: string };

export async function createOrderOnApi(
  payload: CreateOrderPayload,
  fetchImpl: typeof fetch = fetch,
  cookie?: string,
): Promise<CreateOrderApiResult> {
  try {
    const response = await fetchImpl(`${getApiBaseUrl()}/api/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { cookie } : {}),
      },
      body: JSON.stringify(payload),
    });

    const data = (await response.json().catch(() => null)) as {
      order?: OrderSummary;
      viewToken?: string;
      error?: { message?: string };
    } | null;

    if (!response.ok || !data?.order) {
      return {
        ok: false,
        error:
          data?.error?.message ??
          "We could not place your order right now. Please try again.",
      };
    }

    return { ok: true, order: data.order, viewToken: data.viewToken };
  } catch {
    return {
      ok: false,
      error: "Unable to reach the order service. Please try again shortly.",
    };
  }
}

export async function fetchOrderByNumber(
  orderNumber: string,
  options: { token?: string; cookie?: string; fetchImpl?: typeof fetch } = {},
): Promise<{ ok: true; order: OrderSummary } | { ok: false; notFound?: boolean; error: string }> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const query = options.token ? `?token=${encodeURIComponent(options.token)}` : "";
  try {
    const response = await fetchImpl(
      `${getApiBaseUrl()}/api/orders/${encodeURIComponent(orderNumber)}${query}`,
      {
        headers: options.cookie ? { cookie: options.cookie } : undefined,
      },
    );
    const data = (await response.json().catch(() => null)) as {
      order?: OrderSummary;
      error?: { message?: string };
    } | null;

    if (response.status === 404 || response.status === 400 || response.status === 401) {
      return {
        ok: false,
        notFound: response.status === 404 || response.status === 400,
        error: data?.error?.message ?? "Order not found.",
      };
    }

    if (!response.ok || !data?.order) {
      return {
        ok: false,
        error: data?.error?.message ?? "Could not load order details.",
      };
    }

    return { ok: true, order: data.order };
  } catch {
    return {
      ok: false,
      error: "Unable to reach the order service right now.",
    };
  }
}
