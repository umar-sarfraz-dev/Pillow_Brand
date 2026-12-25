import { redirect } from "react-router";
import type { OrderSummary } from "./orders.server";
import { getApiBaseUrl } from "./product-api.server";

export interface AdminOrdersPageData {
  mode: "orders" | "error";
  orders: OrderSummary[];
  summary: {
    totalOrders: number;
    pendingCount: number;
    completedCount: number;
    totalValueMinor: number;
    currency: string;
  };
  error?: string;
}

export async function loadAdminOrdersPage(
  request: Request,
  fetchImpl: typeof fetch = fetch,
): Promise<AdminOrdersPageData> {
  const cookie = request.headers.get("cookie") ?? "";
  if (!cookie) {
    throw redirect("/admin/products");
  }

  try {
    const response = await fetchImpl(
      `${getApiBaseUrl()}/api/admin/orders?page=1&limit=100`,
      {
        headers: { cookie },
      },
    );

    if (response.status === 401 || response.status === 403) {
      throw redirect("/admin/products");
    }

    const data = (await response.json().catch(() => null)) as {
      orders?: OrderSummary[];
      summary?: AdminOrdersPageData["summary"];
      error?: { message?: string };
    } | null;

    if (!response.ok || !data?.orders) {
      return {
        mode: "error",
        orders: [],
        summary: {
          totalOrders: 0,
          pendingCount: 0,
          completedCount: 0,
          totalValueMinor: 0,
          currency: "PKR",
        },
        error: data?.error?.message ?? "Unable to load orders.",
      };
    }

    return {
      mode: "orders",
      orders: data.orders,
      summary: data.summary ?? {
        totalOrders: data.orders.length,
        pendingCount: 0,
        completedCount: 0,
        totalValueMinor: 0,
        currency: "PKR",
      },
    };
  } catch (error) {
    if (error instanceof Response) throw error;
    return {
      mode: "error",
      orders: [],
      summary: {
        totalOrders: 0,
        pendingCount: 0,
        completedCount: 0,
        totalValueMinor: 0,
        currency: "PKR",
      },
      error: "Unable to reach the admin orders service.",
    };
  }
}

export async function submitAdminOrderAction(
  request: Request,
  fetchImpl: typeof fetch = fetch,
) {
  const formData = await request.formData();
  const intent = String(formData.get("intent") ?? "");
  const cookie = request.headers.get("cookie") ?? "";

  if (intent === "logout") {
    await fetchImpl(`${getApiBaseUrl()}/api/auth/logout`, {
      method: "POST",
      headers: { cookie },
    }).catch(() => null);
    throw redirect("/admin/products");
  }

  if (intent !== "updateStatus") {
    return { error: "Unsupported order action." };
  }

  const orderNumber = String(formData.get("orderNumber") ?? "").trim();
  const fulfilmentStatus = String(formData.get("fulfilmentStatus") ?? "").trim();
  const paymentStatus = String(formData.get("paymentStatus") ?? "").trim();

  try {
    const response = await fetchImpl(
      `${getApiBaseUrl()}/api/admin/orders/${encodeURIComponent(orderNumber)}/status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie,
        },
        body: JSON.stringify({
          ...(fulfilmentStatus ? { fulfilmentStatus } : {}),
          ...(paymentStatus ? { paymentStatus } : {}),
        }),
      },
    );

    const data = (await response.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;

    if (!response.ok) {
      return {
        error: data?.error?.message ?? "Failed to update order status.",
      };
    }

    return redirect("/admin/orders?saved=updated");
  } catch {
    return { error: "Unable to reach the admin orders service." };
  }
}
