import { redirect } from "react-router";
import { getApiBaseUrl } from "./product-api.server";

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  imageAlt?: string;
  visible: boolean;
  sortOrder: number;
  productCount: number;
  updatedAt: string;
}

export interface AdminCategoriesPageData {
  mode: "categories" | "error";
  categories: AdminCategory[];
  error?: string;
}

export async function loadAdminCategoriesPage(
  request: Request,
  fetchImpl: typeof fetch = fetch,
): Promise<AdminCategoriesPageData> {
  const cookie = request.headers.get("cookie") ?? "";
  if (!cookie) {
    throw redirect("/admin/products");
  }

  try {
    const response = await fetchImpl(
      `${getApiBaseUrl()}/api/admin/categories`,
      {
        headers: { cookie },
      },
    );

    if (response.status === 401 || response.status === 403) {
      throw redirect("/admin/products");
    }

    const data = (await response.json().catch(() => null)) as {
      categories?: AdminCategory[];
      error?: { message?: string };
    } | null;

    if (!response.ok || !data?.categories) {
      return {
        mode: "error",
        categories: [],
        error: data?.error?.message ?? "Unable to load categories.",
      };
    }

    return {
      mode: "categories",
      categories: data.categories,
    };
  } catch (error) {
    if (error instanceof Response) throw error;
    return {
      mode: "error",
      categories: [],
      error: "Unable to reach the admin categories service.",
    };
  }
}

export async function submitAdminCategoryAction(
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

  if (intent === "delete") {
    const categoryId = String(formData.get("categoryId") ?? "").trim();
    try {
      const response = await fetchImpl(
        `${getApiBaseUrl()}/api/admin/categories/${encodeURIComponent(categoryId)}`,
        {
          method: "DELETE",
          headers: { cookie },
        },
      );
      const data = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!response.ok) {
        return {
          intent,
          error: data?.error?.message ?? "Could not delete category.",
        };
      }
      return redirect("/admin/categories?saved=deleted");
    } catch {
      return { intent, error: "Unable to reach the categories service." };
    }
  }

  if (intent !== "create" && intent !== "update") {
    return { intent, error: "Unsupported category action." };
  }

  const categoryId = String(formData.get("categoryId") ?? "").trim();
  const payload = {
    name: String(formData.get("name") ?? "").trim(),
    slug: String(formData.get("slug") ?? "").trim().toLowerCase(),
    description: String(formData.get("description") ?? "").trim(),
    image: String(formData.get("image") ?? "").trim(),
    imageAlt: String(formData.get("imageAlt") ?? "").trim(),
    visible: formData.get("visible") === "on",
    sortOrder: Number(formData.get("sortOrder") ?? "0"),
  };

  try {
    const url =
      intent === "update"
        ? `${getApiBaseUrl()}/api/admin/categories/${encodeURIComponent(categoryId)}`
        : `${getApiBaseUrl()}/api/admin/categories`;

    const response = await fetchImpl(url, {
      method: intent === "update" ? "PATCH" : "POST",
      headers: {
        "Content-Type": "application/json",
        cookie,
      },
      body: JSON.stringify(payload),
    });

    const data = (await response.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;

    if (!response.ok) {
      return {
        intent,
        error: data?.error?.message ?? "Could not save category.",
      };
    }

    return redirect(
      `/admin/categories?saved=${intent === "create" ? "created" : "updated"}`,
    );
  } catch {
    return { intent, error: "Unable to reach the categories service." };
  }
}
