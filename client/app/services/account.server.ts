import { redirect } from "react-router";
import type { OrderSummary } from "./orders.server";
import { getApiBaseUrl } from "./product-api.server";

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  role: string;
}

export type AccountPageData =
  | { mode: "auth" }
  | {
      mode: "account";
      user: CustomerProfile;
      orders: OrderSummary[];
      error?: string;
    };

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

export async function loadAccountPage(
  request: Request,
  fetchImpl: typeof fetch = fetch,
): Promise<AccountPageData> {
  const cookie = request.headers.get("cookie") ?? "";
  if (!cookie) return { mode: "auth" };

  try {
    const meResponse = await fetchImpl(`${getApiBaseUrl()}/api/auth/me`, {
      headers: { cookie },
    });
    if (!meResponse.ok) return { mode: "auth" };

    const meData = (await meResponse.json().catch(() => null)) as {
      user?: CustomerProfile;
    } | null;
    if (!meData?.user) return { mode: "auth" };

    const ordersResponse = await fetchImpl(
      `${getApiBaseUrl()}/api/orders/mine`,
      {
        headers: { cookie },
      },
    );
    const ordersData = (await ordersResponse.json().catch(() => null)) as {
      orders?: OrderSummary[];
    } | null;

    return {
      mode: "account",
      user: meData.user,
      orders: ordersResponse.ok && ordersData?.orders ? ordersData.orders : [],
    };
  } catch {
    return { mode: "auth" };
  }
}

export async function submitAccountAction(
  request: Request,
  fetchImpl: typeof fetch = fetch,
) {
  const formData = await request.formData();
  const intent = String(formData.get("intent") ?? "");
  const cookie = request.headers.get("cookie") ?? "";

  if (intent === "logout") {
    const logoutRes = await fetchImpl(`${getApiBaseUrl()}/api/auth/logout`, {
      method: "POST",
      headers: { cookie },
    }).catch(() => null);
    const headers = new Headers();
    if (logoutRes) forwardSetCookies(logoutRes, headers);
    return redirect("/account", { headers });
  }

  if (intent === "login") {
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    try {
      const response = await fetchImpl(`${getApiBaseUrl()}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await response.json().catch(() => null)) as {
        user?: { role?: string };
        error?: { message?: string };
      } | null;

      if (!response.ok) {
        return {
          intent,
          error: data?.error?.message ?? "Email or password is incorrect.",
        };
      }

      const headers = new Headers();
      forwardSetCookies(response, headers);
      const targetPath =
        data?.user?.role === "admin" ? "/admin/products" : "/account";
      return redirect(targetPath, { headers });
    } catch {
      return { intent, error: "Unable to sign in right now." };
    }
  }

  if (intent === "register") {
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    try {
      const response = await fetchImpl(
        `${getApiBaseUrl()}/api/auth/register`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password }),
        },
      );
      const data = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!response.ok) {
        return {
          intent,
          error:
            data?.error?.message ??
            "Could not create account. Check your details and password (min 8 characters).",
        };
      }

      const headers = new Headers();
      forwardSetCookies(response, headers);
      return redirect("/account", { headers });
    } catch {
      return { intent, error: "Unable to create account right now." };
    }
  }

  return { intent, error: "Unsupported account action." };
}
