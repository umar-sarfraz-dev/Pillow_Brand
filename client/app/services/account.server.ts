import { redirect } from "react-router";
import type { OrderSummary } from "./orders.server";
import { getApiBaseUrl } from "./product-api.server";
import { getSafeRedirectPath } from "../utils/safe-redirect";

export { getSafeRedirectPath };

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface AccountPageData {
  user: CustomerProfile;
  orders: OrderSummary[];
}

export interface AuthActionResult {
  error: string;
}

function forwardSetCookies(source: Response, targetHeaders: Headers) {
  const getSetCookie = (
    source.headers as Headers & { getSetCookie?: () => string[] }
  ).getSetCookie;
  if (typeof getSetCookie === "function") {
    for (const cookie of getSetCookie.call(source.headers)) {
      targetHeaders.append("Set-Cookie", cookie);
    }
    return;
  }
  const single = source.headers.get("set-cookie");
  if (single) targetHeaders.append("Set-Cookie", single);
}

export async function redirectIfAuthenticated(
  request: Request,
  fetchImpl: typeof fetch = fetch,
) {
  const cookie = request.headers.get("cookie") ?? "";
  if (!cookie.includes("pillow_session=")) return null;

  try {
    const meResponse = await fetchImpl(`${getApiBaseUrl()}/api/auth/me`, {
      headers: { cookie },
    });
    if (!meResponse.ok) return null;

    const meData = (await meResponse.json().catch(() => null)) as {
      user?: CustomerProfile;
    } | null;
    if (!meData?.user) return null;

    return redirect(
      meData.user.role === "admin" ? "/admin/products" : "/account",
    );
  } catch {
    return null;
  }
}

export async function loadAccountPage(
  request: Request,
  fetchImpl: typeof fetch = fetch,
): Promise<AccountPageData> {
  const cookie = request.headers.get("cookie") ?? "";
  if (!cookie) {
    throw redirect("/login");
  }

  let meResponse: Response;
  try {
    meResponse = await fetchImpl(`${getApiBaseUrl()}/api/auth/me`, {
      headers: { cookie },
    });
  } catch {
    throw redirect("/login");
  }

  if (!meResponse.ok) {
    throw redirect("/login");
  }

  const meData = (await meResponse.json().catch(() => null)) as {
    user?: CustomerProfile;
  } | null;
  if (!meData?.user) {
    throw redirect("/login");
  }

  let orders: OrderSummary[] = [];
  if (meData.user.role !== "admin") {
    try {
      const ordersResponse = await fetchImpl(
        `${getApiBaseUrl()}/api/orders/mine`,
        {
          headers: { cookie },
        },
      );
      const ordersData = (await ordersResponse.json().catch(() => null)) as {
        orders?: OrderSummary[];
      } | null;
      if (ordersResponse.ok && ordersData?.orders) {
        orders = ordersData.orders;
      }
    } catch {
      orders = [];
    }
  }

  return {
    user: meData.user,
    orders,
  };
}

export async function submitAccountLogoutAction(
  request: Request,
  fetchImpl: typeof fetch = fetch,
) {
  const cookie = request.headers.get("cookie") ?? "";
  const logoutRes = await fetchImpl(`${getApiBaseUrl()}/api/auth/logout`, {
    method: "POST",
    headers: { cookie },
  }).catch(() => null);
  const headers = new Headers();
  if (logoutRes) forwardSetCookies(logoutRes, headers);
  return redirect("/login", { headers });
}

export async function submitLoginAction(
  request: Request,
  fetchImpl: typeof fetch = fetch,
): Promise<Response | AuthActionResult> {
  const formData = await request.formData();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const safeRedirect = getSafeRedirectPath(
    String(formData.get("redirectTo") ?? ""),
    "/account",
  );

  if (!email || password.length < 8 || password.length > 128) {
    return { error: "Email or password is incorrect." };
  }

  try {
    const response = await fetchImpl(`${getApiBaseUrl()}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    if (response.status === 429) {
      return {
        error: "Too many login attempts. Please wait a minute and try again.",
      };
    }

    const data = (await response.json().catch(() => null)) as {
      user?: { role?: string };
      error?: { message?: string };
    } | null;

    if (!response.ok) {
      return { error: "Email or password is incorrect." };
    }

    const headers = new Headers();
    forwardSetCookies(response, headers);
    const targetPath =
      data?.user?.role === "admin" ? "/admin/products" : safeRedirect;
    return redirect(targetPath, { headers });
  } catch {
    return { error: "Unable to sign in right now. Please try again." };
  }
}

export async function submitSignupAction(
  request: Request,
  fetchImpl: typeof fetch = fetch,
): Promise<Response | AuthActionResult> {
  const formData = await request.formData();
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const safeRedirect = getSafeRedirectPath(
    String(formData.get("redirectTo") ?? ""),
    "/account",
  );

  if (!name || name.length > 120) {
    return { error: "Please enter your full name." };
  }
  if (!email || email.length > 254) {
    return { error: "Please enter a valid email address." };
  }
  if (password.length < 8 || password.length > 128) {
    return { error: "Password must be between 8 and 128 characters." };
  }
  if (password !== confirmPassword) {
    return { error: "Password and confirm password do not match." };
  }

  try {
    const response = await fetchImpl(`${getApiBaseUrl()}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });

    if (response.status === 429) {
      return {
        error: "Too many signup attempts. Please wait a minute and try again.",
      };
    }

    const data = (await response.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;

    if (!response.ok) {
      return {
        error:
          data?.error?.message ??
          "Could not create account. Please check your details and try again.",
      };
    }

    const headers = new Headers();
    forwardSetCookies(response, headers);
    return redirect(safeRedirect, { headers });
  } catch {
    return { error: "Unable to create account right now. Please try again." };
  }
}
