import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { CategorySlug } from "../data/categories";
import { redirect } from "react-router";
import type {
  DimensionUnit,
  Product,
  ProductMaterial,
  ProductStatus,
  ProductVariantOption,
} from "../types/product";
import type { ProductPagination } from "./product-api.server";
import { getApiBaseUrl } from "./product-api.server";

const EMPTY_PAGINATION: ProductPagination = {
  page: 1,
  limit: 100,
  total: 0,
  totalPages: 0,
};

export interface AdminProductsPageData {
  mode: "login" | "forbidden" | "products" | "error";
  products: Product[];
  pagination: ProductPagination;
  error: string | null;
}

export interface AdminFormResult {
  error?: string;
  intent?: string;
}

function getApiUrl(path: string) {
  return `${getApiBaseUrl()}${path}`;
}

function getErrorMessage(data: unknown, fallback: string) {
  if (
    typeof data === "object" &&
    data !== null &&
    "error" in data &&
    typeof data.error === "object" &&
    data.error !== null &&
    "message" in data.error &&
    typeof data.error.message === "string"
  ) {
    return data.error.message;
  }
  return fallback;
}

function getCookie(request: Request) {
  return request.headers.get("Cookie") ?? "";
}

function isProductList(value: unknown): value is Product[] {
  return Array.isArray(value) && value.every((product) => {
    return (
      typeof product === "object" &&
      product !== null &&
      "id" in product &&
      typeof product.id === "string" &&
      "slug" in product &&
      typeof product.slug === "string" &&
      "name" in product &&
      typeof product.name === "string"
    );
  });
}

export async function loadAdminProductsPage(
  request: Request,
  fetchImpl: typeof fetch = fetch,
): Promise<AdminProductsPageData> {
  const cookie = getCookie(request);
  let accessResponse: Response;

  try {
    accessResponse = await fetchImpl(getApiUrl("/api/admin/access"), {
      headers: { Accept: "application/json", Cookie: cookie },
      cache: "no-store",
    });
  } catch {
    return {
      mode: "error",
      products: [],
      pagination: EMPTY_PAGINATION,
      error: "The admin service is unavailable. Try again shortly.",
    };
  }

  if (accessResponse.status === 401) {
    return {
      mode: "login",
      products: [],
      pagination: EMPTY_PAGINATION,
      error: null,
    };
  }
  if (accessResponse.status === 403) {
    return {
      mode: "forbidden",
      products: [],
      pagination: EMPTY_PAGINATION,
      error: "This account does not have administrator access.",
    };
  }
  if (!accessResponse.ok) {
    return {
      mode: "error",
      products: [],
      pagination: EMPTY_PAGINATION,
      error: "Unable to verify administrator access.",
    };
  }

  try {
    const url = new URL(request.url);
    const requestedPage = Number(url.searchParams.get("page") ?? "1");
    const page =
      Number.isSafeInteger(requestedPage) && requestedPage > 0
        ? requestedPage
        : 1;
    const response = await fetchImpl(
      getApiUrl(`/api/admin/products?page=${page}&limit=100`),
      {
        headers: { Accept: "application/json", Cookie: cookie },
        cache: "no-store",
      },
    );
    if (!response.ok) {
      return {
        mode: "error",
        products: [],
        pagination: EMPTY_PAGINATION,
        error: "Unable to load products from the admin catalogue.",
      };
    }

    const data: unknown = await response.json();
    if (
      typeof data !== "object" ||
      data === null ||
      !("products" in data) ||
      !isProductList(data.products) ||
      !("pagination" in data) ||
      typeof data.pagination !== "object" ||
      data.pagination === null
    ) {
      return {
        mode: "error",
        products: [],
        pagination: EMPTY_PAGINATION,
        error: "The admin catalogue returned an unexpected response.",
      };
    }

    const pagination = data.pagination as Partial<ProductPagination>;
    return {
      mode: "products",
      products: data.products,
      pagination: {
        page: pagination.page ?? 1,
        limit: pagination.limit ?? 100,
        total: pagination.total ?? data.products.length,
        totalPages: pagination.totalPages ?? 1,
      },
      error: null,
    };
  } catch {
    return {
      mode: "error",
      products: [],
      pagination: EMPTY_PAGINATION,
      error: "The admin catalogue is unavailable. Try again shortly.",
    };
  }
}

function parsePrice(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const major = Number(match[1]);
  const minor = Number((match[2] ?? "").padEnd(2, "0"));
  const amountMinor = major * 100 + minor;
  return Number.isSafeInteger(amountMinor) ? amountMinor : null;
}

function getString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export function isSafeImageUrl(url: string) {
  if (!url || url.includes("..")) return false;
  if (url.startsWith("/images/")) return true;

  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "res.cloudinary.com" &&
      parsed.pathname.length > 1
    );
  } catch {
    return false;
  }
}

function parseImageLines(value: string) {
  if (!value) return [];
  const images = [];
  for (const line of value.split(/\r?\n/)) {
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;
    const [urlValue, ...altTextParts] = trimmedLine.split("|");
    const url = urlValue?.trim() ?? "";
    if (!isSafeImageUrl(url)) {
      return null;
    }
    images.push({
      url,
      altText: altTextParts.join("|").trim(),
    });
  }
  return images;
}

function parseList(value: string) {
  return [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))];
}

const ALLOWED_UPLOAD_TYPES = new Map<string, string>([
  ["image/webp", ".webp"],
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

function getCloudinaryConfig(): CloudinaryConfig | null {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim() ?? "";
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim() ?? "";
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim() ?? "";
  if (!cloudName || !apiKey || !apiSecret) return null;
  return { cloudName, apiKey, apiSecret };
}

async function uploadFileToCloudinary(
  file: File,
  safeSlug: string,
  index: number,
  config: CloudinaryConfig,
  fetchImpl: typeof fetch,
) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const folder = "pillow-store/products";
  const publicId = `${safeSlug}-${Date.now()}-${index + 1}`;
  const signaturePayload = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${config.apiSecret}`;
  const signature = createHash("sha1").update(signaturePayload).digest("hex");

  const payload = new FormData();
  payload.append("file", file);
  payload.append("api_key", config.apiKey);
  payload.append("timestamp", timestamp);
  payload.append("folder", folder);
  payload.append("public_id", publicId);
  payload.append("signature", signature);

  const response = await fetchImpl(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/upload`,
    {
      method: "POST",
      body: payload,
    },
  );

  if (!response.ok) {
    return {
      error: "Cloudinary image upload failed. Check your Cloudinary credentials.",
    } as const;
  }

  const data = (await response.json().catch(() => null)) as
    | { secure_url?: unknown }
    | null;
  const secureUrl =
    typeof data?.secure_url === "string" ? data.secure_url.trim() : "";

  if (!isSafeImageUrl(secureUrl)) {
    return {
      error: "Cloudinary returned an invalid image URL.",
    } as const;
  }

  return { url: secureUrl } as const;
}

async function saveUploadedProductImages(
  formData: FormData,
  slug: string,
  productName: string,
  fetchImpl: typeof fetch = fetch,
) {
  const entries = formData.getAll("imageUpload");
  const pendingAlts = formData.getAll("pendingImageAlt");
  const uploaded: Array<{ url: string; altText: string }> = [];
  const cloudinaryConfig = getCloudinaryConfig();

  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (!(entry instanceof File) || entry.size === 0) continue;

    if (entry.size > MAX_UPLOAD_BYTES) {
      return {
        error: "Each uploaded image must be 5 MB or smaller.",
      } as const;
    }

    const ext = ALLOWED_UPLOAD_TYPES.get(entry.type);
    if (!ext) {
      return {
        error: "Uploaded images must be WebP, JPEG, or PNG files.",
      } as const;
    }

    const safeSlug = slug.replace(/[^a-z0-9-]/g, "") || "product";
    let uploadedUrl: string;

    if (cloudinaryConfig) {
      const cloudResult = await uploadFileToCloudinary(
        entry,
        safeSlug,
        index,
        cloudinaryConfig,
        fetchImpl,
      );
      if ("error" in cloudResult) {
        return { error: cloudResult.error } as const;
      }
      uploadedUrl = cloudResult.url;
    } else {
      const filename = `${safeSlug}-${Date.now()}-${index + 1}${ext}`;
      const uploadsDir = path.resolve(
        process.cwd(),
        "public",
        "images",
        "uploads",
      );
      try {
        await mkdir(uploadsDir, { recursive: true });
        const buffer = Buffer.from(await entry.arrayBuffer());
        await writeFile(path.join(uploadsDir, filename), buffer);
      } catch {
        return {
          error:
            "Image upload is unavailable on read-only hosting. Configure Cloudinary or paste a Cloudinary image URL instead.",
        } as const;
      }
      uploadedUrl = `/images/uploads/${filename}`;
    }

    const pendingAltEntry = pendingAlts[index];
    const customAlt =
      typeof pendingAltEntry === "string" ? pendingAltEntry.trim() : "";

    uploaded.push({
      url: uploadedUrl,
      altText: customAlt || productName || "Pillow product image",
    });
  }

  return { uploaded } as const;
}

function parseMaterials(value: string): ProductMaterial[] | null {
  if (!value) return [];
  const materials: ProductMaterial[] = [];

  for (const part of value.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;

    const percentMatch = /^(.+?)\s*(?:\((\d{1,3})%\)|:\s*(\d{1,3})%?)$/.exec(
      trimmed,
    );
    if (percentMatch) {
      const name = percentMatch[1]?.trim() ?? "";
      const pct = Number(percentMatch[2] ?? percentMatch[3]);
      if (!name || !Number.isFinite(pct) || pct < 0 || pct > 100) {
        return null;
      }
      materials.push({ name, compositionPercent: pct });
    } else {
      materials.push({ name: trimmed });
    }
  }

  return materials;
}

function parseDimensionNumber(value: string): number | undefined | null {
  if (!value) return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

function parseCareInstructions(value: string): string[] {
  if (!value) return [];
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function getVariantValues(
  variants: Product["variants"],
  names: readonly string[],
) {
  const acceptedNames = new Set(names.map((name) => name.toLowerCase()));
  return [
    ...new Set(
      (variants ?? []).flatMap((variant) =>
        variant.options
          .filter((option) => acceptedNames.has(option.name.toLowerCase()))
          .map((option) => option.value),
      ),
    ),
  ].join(", ");
}

function getVariantSignature(options: readonly ProductVariantOption[]) {
  return options
    .map(({ name, value }) => `${name.toLocaleLowerCase()}:${value.toLocaleLowerCase()}`)
    .sort()
    .join("|");
}

export function parseAdminProductForm(formData: FormData) {
  const slug = getString(formData, "slug").toLowerCase();
  const name = getString(formData, "name");
  const category = getString(formData, "category");
  const status = getString(formData, "status");
  const detailsStatus = getString(formData, "detailsStatus");
  const currency = getString(formData, "currency").toUpperCase();
  const stockValue = getString(formData, "stockQuantity");
  const clearStock = formData.get("clearStock") === "on";
  const stockQuantity = stockValue === "" ? undefined : Number(stockValue);
  const clearPrice = formData.get("clearPrice") === "on";
  const clearSalePrice = formData.get("clearSalePrice") === "on";
  const price = clearPrice ? undefined : parsePrice(formData.get("price"));
  const salePrice = clearSalePrice
    ? undefined
    : parsePrice(formData.get("salePrice"));
  const images = parseImageLines(getString(formData, "images"));

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return { error: "Use a valid product URL slug." } as const;
  }
  if (!name || name.length > 200) {
    return { error: "Enter a product name up to 200 characters." } as const;
  }
  if (!["bedsheets", "pillows", "pillow-covers"].includes(category)) {
    return { error: "Choose a valid product category." } as const;
  }
  if (!["draft", "active", "archived"].includes(status)) {
    return { error: "Choose a valid product status." } as const;
  }
  if (!["coming-soon", "complete"].includes(detailsStatus)) {
    return { error: "Choose a valid product details status." } as const;
  }
  if (
    stockValue !== "" &&
    (!/^(0|[1-9]\d*)$/.test(stockValue) ||
      stockQuantity === undefined ||
      !Number.isSafeInteger(stockQuantity))
  ) {
    return { error: "Stock must be a non-negative whole number." } as const;
  }
  if (price === null || salePrice === null) {
    return {
      error: "Prices must be non-negative amounts with up to two decimal places.",
    } as const;
  }
  if ((price !== undefined || salePrice !== undefined) && !/^[A-Z]{3}$/.test(currency)) {
    return { error: "Enter a three-letter ISO currency code for prices." } as const;
  }
  if (salePrice !== undefined && (price === undefined || salePrice >= price)) {
    return { error: "Sale price must be lower than the regular price." } as const;
  }
  if (!images) {
    return {
      error:
        "Each image must use /images/... or a valid https://res.cloudinary.com/... URL.",
    } as const;
  }
  if (
    detailsStatus === "complete" &&
    (price === undefined || images.length === 0)
  ) {
    return {
      error:
        "Add a verified product price and at least one image before marking details complete.",
    } as const;
  }

  const sizes = parseList(getString(formData, "sizes"));
  const colours = parseList(getString(formData, "colours"));
  const variants = sizes.length || colours.length
    ? (sizes.length ? sizes : [""]).flatMap((size, sizeIndex) =>
        (colours.length ? colours : [""]).map((colour, colourIndex) => ({
          id: `option-${sizeIndex + 1}-${colourIndex + 1}`,
          options: [
            ...(size ? [{ name: "Size", value: size }] : []),
            ...(colour ? [{ name: "Colour", value: colour }] : []),
          ],
        })),
      )
    : undefined;

  const materials = parseMaterials(getString(formData, "materials"));
  if (!materials) {
    return {
      error: "Materials must use 'Name' or 'Name (100%)' with a percentage from 0 to 100.",
    } as const;
  }

  const dimensionUnit = getString(formData, "dimensionUnit");
  const dimLength = parseDimensionNumber(getString(formData, "dimensionLength"));
  const dimWidth = parseDimensionNumber(getString(formData, "dimensionWidth"));
  const dimHeight = parseDimensionNumber(getString(formData, "dimensionHeight"));
  if (dimLength === null || dimWidth === null || dimHeight === null) {
    return { error: "Dimensions must be non-negative numbers." } as const;
  }
  const hasAnyDimension =
    dimLength !== undefined || dimWidth !== undefined || dimHeight !== undefined;
  if (
    hasAnyDimension &&
    !["mm", "cm", "m", "in"].includes(dimensionUnit)
  ) {
    return { error: "Choose a valid dimension unit (cm, in, mm, m)." } as const;
  }
  const dimensions = hasAnyDimension
    ? {
        unit: dimensionUnit as DimensionUnit,
        ...(dimLength !== undefined ? { length: dimLength } : {}),
        ...(dimWidth !== undefined ? { width: dimWidth } : {}),
        ...(dimHeight !== undefined ? { height: dimHeight } : {}),
      }
    : undefined;

  const careInstructions = parseCareInstructions(
    getString(formData, "careInstructions"),
  );

  return {
    product: {
      slug,
      name,
      category: { slug: category as CategorySlug },
      description: getString(formData, "description"),
      images,
      ...(clearPrice ? { price: null } : {}),
      ...(!clearPrice && price !== undefined
        ? { price: { amountMinor: price, currency } }
        : {}),
      ...(clearSalePrice ? { salePrice: null } : {}),
      ...(!clearSalePrice && salePrice !== undefined
        ? { salePrice: { amountMinor: salePrice, currency } }
        : {}),
      variants: variants ?? [],
      materials,
      ...(dimensions ? { dimensions } : {}),
      careInstructions,
      status: status as ProductStatus,
      detailsStatus,
      ...(clearStock ? { stockQuantity: null } : {}),
      ...(!clearStock && stockQuantity !== undefined ? { stockQuantity } : {}),
    },
  } as const;
}

export async function submitAdminProductAction(
  request: Request,
  fetchImpl: typeof fetch = fetch,
) {
  const formData = await request.formData();
  const intent = getString(formData, "intent");
  const cookie = getCookie(request);

  if (intent === "login") {
    const email = getString(formData, "email");
    const password = formData.get("password");
    if (!email || typeof password !== "string" || password.length < 12) {
      return {
        error: "Enter your admin email and password.",
        intent,
      } satisfies AdminFormResult;
    }
    try {
      const login = await fetchImpl(getApiUrl("/api/auth/login"), {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data: unknown = await login.json();
      if (!login.ok) {
        return {
          error: getErrorMessage(data, "Unable to sign in."),
          intent,
        } satisfies AdminFormResult;
      }

      const user =
        typeof data === "object" && data !== null && "user" in data
          ? data.user
          : null;
      if (
        typeof user !== "object" ||
        user === null ||
        !("role" in user) ||
        user.role !== "admin"
      ) {
        return {
          error: "This account does not have administrator access.",
          intent,
        } satisfies AdminFormResult;
      }

      const setCookie =
        typeof login.headers.getSetCookie === "function"
          ? login.headers.getSetCookie()[0]
          : login.headers.get("set-cookie");
      if (!setCookie) {
        return {
          error: "The admin session could not be established.",
          intent,
        } satisfies AdminFormResult;
      }
      return redirect("/admin/products", {
        status: 303,
        headers: { "Set-Cookie": setCookie },
      });
    } catch {
      return {
        error: "The admin service is unavailable. Try again shortly.",
        intent,
      } satisfies AdminFormResult;
    }
  }

  if (intent === "logout") {
    try {
      const logout = await fetchImpl(getApiUrl("/api/auth/logout"), {
        method: "POST",
        headers: { Accept: "application/json", Cookie: cookie },
      });
      const setCookie =
        typeof logout.headers.getSetCookie === "function"
          ? logout.headers.getSetCookie()[0]
          : logout.headers.get("set-cookie");
      return redirect("/admin/products", {
        status: 303,
        headers: setCookie ? { "Set-Cookie": setCookie } : undefined,
      });
    } catch {
      return {
        error: "Unable to sign out right now.",
        intent,
      } satisfies AdminFormResult;
    }
  }

  if (intent === "delete") {
    const productId = getString(formData, "productId");
    if (!/^[a-f\d]{24}$/i.test(productId)) {
      return {
        error: "Select a valid product to delete.",
        intent,
      } satisfies AdminFormResult;
    }
    try {
      const response = await fetchImpl(
        getApiUrl(`/api/admin/products/${encodeURIComponent(productId)}`),
        {
          method: "DELETE",
          headers: { Accept: "application/json", Cookie: cookie },
        },
      );
      if (!response.ok) {
        const data: unknown = await response.json();
        return {
          error: getErrorMessage(data, "Unable to delete the product."),
          intent,
        } satisfies AdminFormResult;
      }
      return redirect("/admin/products?saved=deleted", { status: 303 });
    } catch {
      return {
        error: "The product service is unavailable. Try again shortly.",
        intent,
      } satisfies AdminFormResult;
    }
  }

  if (intent === "updateStock") {
    const productId = getString(formData, "productId");
    const stockValue = getString(formData, "stockQuantity");
    if (!/^[a-f\d]{24}$/i.test(productId)) {
      return {
        error: "Select a valid product to update stock.",
        intent,
      } satisfies AdminFormResult;
    }
    const parsedStock =
      stockValue === ""
        ? null
        : /^(0|[1-9]\d*)$/.test(stockValue) &&
            Number.isSafeInteger(Number(stockValue))
          ? Number(stockValue)
          : undefined;
    if (parsedStock === undefined) {
      return {
        error: "Stock must be a non-negative whole number.",
        intent,
      } satisfies AdminFormResult;
    }
    try {
      const response = await fetchImpl(
        getApiUrl(`/api/admin/products/${encodeURIComponent(productId)}`),
        {
          method: "PATCH",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            Cookie: cookie,
          },
          body: JSON.stringify({ stockQuantity: parsedStock }),
        },
      );
      if (!response.ok) {
        const data: unknown = await response.json();
        return {
          error: getErrorMessage(data, "Unable to update stock quantity."),
          intent,
        } satisfies AdminFormResult;
      }
      return redirect("/admin/products?saved=stock", { status: 303 });
    } catch {
      return {
        error: "The product service is unavailable. Try again shortly.",
        intent,
      } satisfies AdminFormResult;
    }
  }

  if (intent !== "create" && intent !== "update") {
    return { error: "Unsupported product action.", intent } satisfies AdminFormResult;
  }

  const uploadSlug = getString(formData, "slug").toLowerCase();
  const uploadName = getString(formData, "name");
  const uploadResult = await saveUploadedProductImages(
    formData,
    uploadSlug,
    uploadName,
    fetchImpl,
  );
  if ("error" in uploadResult) {
    return { error: uploadResult.error, intent } satisfies AdminFormResult;
  }
  if (uploadResult.uploaded.length > 0) {
    const existingLines = getString(formData, "images");
    const uploadedLines = uploadResult.uploaded
      .map((img) => `${img.url} | ${img.altText}`)
      .join("\n");
    formData.set(
      "images",
      existingLines ? `${existingLines}\n${uploadedLines}` : uploadedLines,
    );
  }

  const parsed = parseAdminProductForm(formData);
  if ("error" in parsed) {
    return { error: parsed.error, intent } satisfies AdminFormResult;
  }

  const productId = getString(formData, "productId");
  if (intent === "update" && !/^[a-f\d]{24}$/i.test(productId)) {
    return { error: "Select a valid product to update.", intent } satisfies AdminFormResult;
  }

  try {
    let productPayload: Record<string, unknown> = { ...parsed.product };
    if (intent === "update") {
      const currentResponse = await fetchImpl(
        getApiUrl(`/api/admin/products/${encodeURIComponent(productId)}`),
        {
          headers: { Accept: "application/json", Cookie: cookie },
          cache: "no-store",
        },
      );
      if (!currentResponse.ok) {
        const currentData: unknown = await currentResponse.json();
        return {
          error: getErrorMessage(currentData, "Unable to load the product for editing."),
          intent,
        } satisfies AdminFormResult;
      }
      const currentData: unknown = await currentResponse.json();
      if (
        typeof currentData !== "object" ||
        currentData === null ||
        !("product" in currentData) ||
        typeof currentData.product !== "object" ||
        currentData.product === null
      ) {
        return {
          error: "The product service returned unexpected edit data.",
          intent,
        } satisfies AdminFormResult;
      }
      const currentProduct = currentData.product as Product;
      const requestedSizes = parseList(getString(formData, "sizes")).join(", ");
      const requestedColours = parseList(getString(formData, "colours")).join(", ");
      const previousSizes = getVariantValues(currentProduct.variants, ["size"]);
      const previousColours = getVariantValues(currentProduct.variants, [
        "colour",
        "color",
      ]);
      if (
        requestedSizes === previousSizes &&
        requestedColours === previousColours
      ) {
        delete productPayload.variants;
      } else {
        const newVariants = Array.isArray(productPayload.variants)
          ? productPayload.variants
          : [];
        const previousByOptions = new Map(
          (currentProduct.variants ?? []).map((variant) => [
            getVariantSignature(variant.options),
            variant,
          ]),
        );
        productPayload.variants = newVariants.map((value) => {
          if (typeof value !== "object" || value === null || !("options" in value) || !Array.isArray(value.options)) {
            return value;
          }
          const options = value.options as readonly ProductVariantOption[];
          const previous = previousByOptions.get(
            getVariantSignature(options),
          );
          return previous
            ? {
                ...value,
                id: previous.id,
                ...(previous.sku ? { sku: previous.sku } : {}),
                ...(previous.price ? { price: previous.price } : {}),
                ...(previous.salePrice
                  ? { salePrice: previous.salePrice }
                  : {}),
                ...(previous.images ? { images: previous.images } : {}),
              }
            : value;
        });
      }
    }

    const response = await fetchImpl(
      getApiUrl(
        intent === "create"
          ? "/api/admin/products"
          : `/api/admin/products/${encodeURIComponent(productId)}`,
      ),
      {
        method: intent === "create" ? "POST" : "PATCH",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Cookie: cookie,
        },
        body: JSON.stringify(productPayload),
      },
    );
    const data: unknown = await response.json();
    if (!response.ok) {
      return {
        error: getErrorMessage(
          data,
          "The product could not be saved. Check the fields and try again.",
        ),
        intent,
      } satisfies AdminFormResult;
    }

    return redirect(
      `/admin/products?saved=${intent === "create" ? "created" : "updated"}`,
      {
        status: 303,
      },
    );
  } catch {
    return {
      error: "The product service is unavailable. Try again shortly.",
      intent,
    } satisfies AdminFormResult;
  }
}
