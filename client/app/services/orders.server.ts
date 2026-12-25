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
}

export type CreateOrderApiResult =
  | { ok: true; order: OrderSummary }
  | { ok: false; error: string };

export async function createOrderOnApi(
  payload: CreateOrderPayload,
  fetchImpl: typeof fetch = fetch,
): Promise<CreateOrderApiResult> {
  try {
    const response = await fetchImpl(`${getApiBaseUrl()}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = (await response.json().catch(() => null)) as {
      order?: OrderSummary;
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

    return { ok: true, order: data.order };
  } catch {
    return {
      ok: false,
      error: "Unable to reach the order service. Please try again shortly.",
    };
  }
}

export async function fetchOrderByNumber(
  orderNumber: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: true; order: OrderSummary } | { ok: false; notFound?: boolean; error: string }> {
  try {
    const response = await fetchImpl(
      `${getApiBaseUrl()}/api/orders/${encodeURIComponent(orderNumber)}`,
    );
    const data = (await response.json().catch(() => null)) as {
      order?: OrderSummary;
      error?: { message?: string };
    } | null;

    if (response.status === 404 || response.status === 400) {
      return {
        ok: false,
        notFound: true,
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
