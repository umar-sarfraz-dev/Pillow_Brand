import type { CategorySlug } from "../data/categories";
import type { Product } from "../types/product";
import type { ProductSample } from "../types/product-sample";
import type {
  ProductFilterFacets,
  ProductFilters,
} from "../types/product-filters";
import type { ProductCatalogSortId } from "../utils/product-catalog";

export interface ProductPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type ProductListApiResult =
  | {
      ok: true;
      products: Product[];
      pagination: ProductPagination;
    }
  | {
      ok: false;
      error: string;
    };

export type ProductDetailApiResult =
  | {
      ok: true;
      product: Product;
    }
  | {
      ok: false;
      notFound: boolean;
      error: string;
    };

export type ProductSampleListApiResult =
  | { ok: true; samples: ProductSample[] }
  | { ok: false; error: string };

export type ProductFilterFacetsApiResult =
  | { ok: true; facets: ProductFilterFacets }
  | { ok: false; error: string };

const DEFAULT_API_BASE_URL = "http://127.0.0.1:4000";
const REQUEST_TIMEOUT_MS = 5000;
const PRODUCT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function getApiBaseUrl(): string {
  const configured =
    process.env.PILLOW_API_URL?.trim() ||
    (typeof import.meta !== "undefined"
      ? import.meta.env?.VITE_PILLOW_API_URL?.trim()
      : undefined);
  if (!configured) return DEFAULT_API_BASE_URL;
  return configured.replace(/\/+$/, "");
}

export function parsePositivePageParam(value: string | null): number {
  if (!value || !/^[1-9]\d*$/.test(value)) return 1;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : 1;
}

function addProductFilters(params: URLSearchParams, filters: ProductFilters) {
  filters.categories.forEach((value) => params.append("category", value));
  filters.colors.forEach((value) => params.append("color", value));
  filters.sizes.forEach((value) => params.append("size", value));
  filters.sleeperPositions.forEach((value) =>
    params.append("sleeperPosition", value),
  );
  filters.lofts.forEach((value) => params.append("loft", value));
  filters.materials.forEach((value) => params.append("material", value));
  if (filters.currency && filters.minPriceMinor !== undefined) {
    params.set("minPrice", String(filters.minPriceMinor));
  }
  if (filters.currency && filters.maxPriceMinor !== undefined) {
    params.set("maxPrice", String(filters.maxPriceMinor));
  }
  if (
    filters.currency &&
    (filters.minPriceMinor !== undefined ||
      filters.maxPriceMinor !== undefined)
  ) {
    params.set("currency", filters.currency);
  }
}

function isFacetOptions(value: unknown): value is ProductFilterFacets["colors"] {
  return (
    Array.isArray(value) &&
    value.every(
      (option) =>
        typeof option === "object" &&
        option !== null &&
        "value" in option &&
        typeof option.value === "string" &&
        "count" in option &&
        typeof option.count === "number" &&
        Number.isSafeInteger(option.count) &&
        option.count >= 0,
    )
  );
}

function isProductFilterFacets(value: unknown): value is ProductFilterFacets {
  if (typeof value !== "object" || value === null) return false;
  const facets = value as Record<string, unknown>;

  if (
    !isFacetOptions(facets.categories) ||
    !isFacetOptions(facets.colors) ||
    !isFacetOptions(facets.sizes) ||
    !isFacetOptions(facets.sleeperPositions) ||
    !isFacetOptions(facets.lofts) ||
    !isFacetOptions(facets.materials)
  ) {
    return false;
  }

  if (facets.price === null) return true;
  if (typeof facets.price !== "object") return false;
  const price = facets.price as Record<string, unknown>;

  return (
    typeof price.currency === "string" &&
    /^[A-Z]{3}$/.test(price.currency) &&
    typeof price.minPriceMinor === "number" &&
    Number.isSafeInteger(price.minPriceMinor) &&
    typeof price.maxPriceMinor === "number" &&
    Number.isSafeInteger(price.maxPriceMinor) &&
    price.minPriceMinor >= 0 &&
    price.maxPriceMinor >= price.minPriceMinor
  );
}

export async function fetchProducts(
  options: {
    page?: number;
    limit?: number;
    category?: CategorySlug;
    q?: string;
    sort?: ProductCatalogSortId;
    filters?: ProductFilters;
  } = {},
  fetchImpl: typeof fetch = fetch,
): Promise<ProductListApiResult> {
  const params = new URLSearchParams();
  if (options.page !== undefined) params.set("page", String(options.page));
  if (options.limit !== undefined) params.set("limit", String(options.limit));
  if (options.category !== undefined) params.set("category", options.category);
  if (options.filters) addProductFilters(params, options.filters);
  if (options.q !== undefined) params.set("q", options.q);
  if (options.sort !== undefined) params.set("sort", options.sort);

  const query = params.toString();
  const url = `${getApiBaseUrl()}/api/products${query ? `?${query}` : ""}`;

  try {
    const response = await fetchImpl(url, {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      return {
        ok: false,
        error: "Product catalog is temporarily unavailable. Please try again later.",
      };
    }

    const data = (await response.json()) as {
      products?: unknown;
      pagination?: Partial<ProductPagination>;
    };

    if (!Array.isArray(data?.products) || !data?.pagination) {
      return {
        ok: false,
        error: "Received an unexpected response from the product catalog.",
      };
    }

    return {
      ok: true,
      products: data.products as Product[],
      pagination: {
        page: data.pagination.page ?? options.page ?? 1,
        limit: data.pagination.limit ?? options.limit ?? 20,
        total: data.pagination.total ?? data.products.length,
        totalPages: data.pagination.totalPages ?? 0,
      },
    };
  } catch {
    return {
      ok: false,
      error: "Unable to connect to the product catalog right now.",
    };
  }
}

export async function fetchProductFilterFacets(
  filters: ProductFilters,
  q?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ProductFilterFacetsApiResult> {
  const params = new URLSearchParams();
  addProductFilters(params, filters);
  if (q) params.set("q", q);
  const query = params.toString();
  const url = `${getApiBaseUrl()}/api/products/facets${query ? `?${query}` : ""}`;

  try {
    const response = await fetchImpl(url, {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      return {
        ok: false,
        error: "Product filters are temporarily unavailable. Please try again later.",
      };
    }

    const data: unknown = await response.json();
    if (
      typeof data !== "object" ||
      data === null ||
      !("facets" in data) ||
      !isProductFilterFacets(data.facets)
    ) {
      return {
        ok: false,
        error: "Received an unexpected response from product filters.",
      };
    }

    return { ok: true, facets: data.facets };
  } catch {
    return {
      ok: false,
      error: "Unable to connect to product filters right now.",
    };
  }
}

function isProductSample(value: unknown): value is ProductSample {
  if (typeof value !== "object" || value === null) return false;
  const sample = value as Record<string, unknown>;

  return (
    typeof sample.id === "string" &&
    typeof sample.slug === "string" &&
    sample.source === "sample" &&
    typeof sample.name === "string" &&
    typeof sample.category === "string" &&
    typeof sample.image === "string" &&
    sample.image.startsWith("/images/") &&
    typeof sample.altText === "string" &&
    sample.detailsStatus === "coming-soon" &&
    sample.purchasable === false
  );
}

export async function fetchProductSamples(
  fetchImpl: typeof fetch = fetch,
): Promise<ProductSampleListApiResult> {
  try {
    const response = await fetchImpl(
      `${getApiBaseUrl()}/api/dev/product-samples`,
      {
        method: "GET",
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );

    if (!response.ok) {
      return {
        ok: false,
        error: "Image samples are temporarily unavailable. Please try again later.",
      };
    }

    const data: unknown = await response.json();
    if (
      typeof data !== "object" ||
      data === null ||
      !("samples" in data) ||
      !Array.isArray(data.samples) ||
      !data.samples.every(isProductSample)
    ) {
      return {
        ok: false,
        error: "Received an unexpected response from image samples.",
      };
    }

    return { ok: true, samples: data.samples };
  } catch {
    return {
      ok: false,
      error: "Unable to connect to image samples right now.",
    };
  }
}

export async function fetchProductBySlug(
  slug: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ProductDetailApiResult> {
  const normalizedSlug = slug.trim().toLowerCase();
  if (!PRODUCT_SLUG_PATTERN.test(normalizedSlug)) {
    return {
      ok: false,
      notFound: true,
      error: "Product not found.",
    };
  }

  const url = `${getApiBaseUrl()}/api/products/${encodeURIComponent(normalizedSlug)}`;

  try {
    const response = await fetchImpl(url, {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (response.status === 404 || response.status === 400) {
      return {
        ok: false,
        notFound: true,
        error: "Product not found.",
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        notFound: false,
        error: "Product details are temporarily unavailable. Please try again later.",
      };
    }

    const data = (await response.json()) as { product?: unknown };
    if (!data || typeof data.product !== "object" || data.product === null) {
      return {
        ok: false,
        notFound: false,
        error: "Received an unexpected response for this product.",
      };
    }

    return {
      ok: true,
      product: data.product as Product,
    };
  } catch {
    return {
      ok: false,
      notFound: false,
      error: "Unable to connect to the product catalog right now.",
    };
  }
}
