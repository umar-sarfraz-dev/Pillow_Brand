import { redirect } from "react-router";
import { getApiBaseUrl } from "./product-api.server";

export interface AdminCoupon {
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

export type AdminCouponsPageData =
  | { mode: "coupons"; coupons: AdminCoupon[] }
  | { mode: "error"; coupons: []; error: string };

export async function loadAdminCouponsPage(
  request: Request,
  fetchImpl: typeof fetch = fetch,
): Promise<AdminCouponsPageData> {
  const cookie = request.headers.get("cookie") ?? "";
  if (!cookie) throw redirect("/admin/products");

  try {
    const response = await fetchImpl(
      `${getApiBaseUrl()}/api/admin/coupons`,
      { headers: { cookie } },
    );

    if (response.status === 401 || response.status === 403) {
      throw redirect("/admin/products");
    }

    const data = (await response.json().catch(() => null)) as {
      coupons?: AdminCoupon[];
      error?: { message?: string };
    } | null;

    if (!response.ok || !data?.coupons) {
      return {
        mode: "error",
        coupons: [],
        error: data?.error?.message ?? "Unable to load coupons.",
      };
    }

    return { mode: "coupons", coupons: data.coupons };
  } catch (error) {
    if (error instanceof Response) throw error;
    return {
      mode: "error",
      coupons: [],
      error: "Unable to reach the admin coupons service.",
    };
  }
}

export async function submitAdminCouponAction(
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

  if (intent === "toggle") {
    const id = String(formData.get("couponId") ?? "").trim();
    const active = formData.get("nextActive") === "true";
    const response = await fetchImpl(
      `${getApiBaseUrl()}/api/admin/coupons/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({ active }),
      },
    );
    if (!response.ok) return { intent, error: "Failed to update coupon." };
    return redirect("/admin/coupons?saved=updated");
  }

  if (intent === "delete") {
    const id = String(formData.get("couponId") ?? "").trim();
    const response = await fetchImpl(
      `${getApiBaseUrl()}/api/admin/coupons/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: { cookie },
      },
    );
    if (!response.ok) return { intent, error: "Failed to delete coupon." };
    return redirect("/admin/coupons?saved=deleted");
  }

  if (intent !== "create") {
    return { intent, error: "Unsupported coupon action." };
  }

  const discountType =
    String(formData.get("discountType") ?? "percentage") === "fixed"
      ? "fixed"
      : "percentage";
  const rawValue = Number(formData.get("discountValue") ?? "0");
  const discountValue =
    discountType === "fixed" ? Math.round(rawValue * 100) : Math.round(rawValue);
  const rawMinOrder = Number(formData.get("minOrderPkr") ?? "0");
  const minOrderMinor =
    Number.isFinite(rawMinOrder) && rawMinOrder > 0
      ? Math.round(rawMinOrder * 100)
      : 0;
  const maxUsesRaw = String(formData.get("maxUses") ?? "").trim();
  const expiresAt = String(formData.get("expiresAt") ?? "").trim();

  const response = await fetchImpl(`${getApiBaseUrl()}/api/admin/coupons`, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({
      code: String(formData.get("code") ?? "").trim().toUpperCase(),
      discountType,
      discountValue,
      minOrderMinor,
      ...(maxUsesRaw ? { maxUses: Number(maxUsesRaw) } : {}),
      ...(expiresAt ? { expiresAt } : {}),
      active: true,
    }),
  });

  const data = (await response.json().catch(() => null)) as {
    error?: { message?: string };
  } | null;

  if (!response.ok) {
    return {
      intent,
      error: data?.error?.message ?? "Could not create coupon.",
    };
  }

  return redirect("/admin/coupons?saved=created");
}
