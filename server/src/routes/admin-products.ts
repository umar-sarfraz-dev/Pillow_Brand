import { Router, type Response } from "express";
import type { CategorySlug } from "../../../client/app/data/categories.ts";
import type {
  DimensionUnit,
  Money,
  ProductDimensions,
  ProductDetailsStatus,
  ProductImage,
  ProductMaterial,
  ProductSeoMetadata,
  ProductStatus,
  ProductVariant,
  ProductVariantOption,
} from "../../../client/app/types/product.ts";
import { isProductCategorySlug } from "../models/product.ts";
import {
  isValidProductId,
  type AdminProductListOptions,
  type ProductAdminRepository,
  type ProductCreateInput,
  type ProductUpdateInput,
} from "../repositories/product-admin.ts";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const PRODUCT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;

const ALLOWED_QUERY_PARAMETERS = new Set(["page", "limit", "category", "status"]);
const PRODUCT_STATUSES = new Set<ProductStatus>(["draft", "active", "archived"]);
const PRODUCT_DETAILS_STATUSES = new Set<ProductDetailsStatus>([
  "coming-soon",
  "complete",
]);
const DIMENSION_UNITS = new Set<DimensionUnit>(["mm", "cm", "m", "in"]);
const PRODUCT_KEYS = new Set([
  "slug",
  "name",
  "category",
  "description",
  "images",
  "price",
  "salePrice",
  "variants",
  "materials",
  "dimensions",
  "careInstructions",
  "seo",
  "status",
  "detailsStatus",
  "stockQuantity",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(record: Record<string, unknown>, allowedKeys: Set<string>) {
  return Object.keys(record).every((key) => allowedKeys.has(key));
}

function sendError(
  response: Response,
  status: number,
  code: string,
  message: string,
) {
  response.status(status).json({ error: { code, message } });
}

function parsePositiveInteger(
  value: unknown,
  fallback: number,
  max?: number,
): { valid: true; value: number } | { valid: false } {
  if (value === undefined) return { valid: true, value: fallback };
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    return { valid: false };
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || (max !== undefined && parsed > max)) {
    return { valid: false };
  }
  return { valid: true, value: parsed };
}

function parseNonEmptyString(value: unknown, maxLength = 500): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= maxLength ? trimmed : null;
}

function parseOptionalString(value: unknown, maxLength = 5000): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length <= maxLength ? trimmed : null;
}

function parseMoney(value: unknown): Money | null {
  if (!isRecord(value) || !hasOnlyKeys(value, new Set(["amountMinor", "currency"]))) {
    return null;
  }
  if (
    typeof value.amountMinor !== "number" ||
    !Number.isSafeInteger(value.amountMinor) ||
    value.amountMinor < 0 ||
    typeof value.currency !== "string"
  ) {
    return null;
  }
  const currency = value.currency.trim().toUpperCase();
  if (!CURRENCY_PATTERN.test(currency)) return null;

  return { amountMinor: value.amountMinor, currency };
}

function isValidSaleAgainstRegular(salePrice: Money, price?: Money): boolean {
  return (
    price !== undefined &&
    salePrice.amountMinor < price.amountMinor &&
    salePrice.currency === price.currency
  );
}

function parseImages(value: unknown): ProductImage[] | null {
  if (!Array.isArray(value)) return null;
  const images: ProductImage[] = [];

  for (const item of value) {
    if (!isRecord(item) || !hasOnlyKeys(item, new Set(["url", "altText"]))) {
      return null;
    }
    const url = parseNonEmptyString(item.url, 2000);
    if (!url) return null;

    let altText = "";
    if (item.altText !== undefined) {
      if (typeof item.altText !== "string" || item.altText.length > 500) {
        return null;
      }
      altText = item.altText;
    }

    images.push({ url, altText });
  }

  return images;
}

function parseVariantOptions(value: unknown): ProductVariantOption[] | null {
  if (!Array.isArray(value)) return null;
  const options: ProductVariantOption[] = [];

  for (const item of value) {
    if (!isRecord(item) || !hasOnlyKeys(item, new Set(["name", "value"]))) {
      return null;
    }
    const name = parseNonEmptyString(item.name, 100);
    const optionValue = parseNonEmptyString(item.value, 100);
    if (!name || !optionValue) return null;
    options.push({ name, value: optionValue });
  }

  return options;
}

function parseVariants(value: unknown): ProductVariant[] | null {
  if (!Array.isArray(value)) return null;
  const allowedKeys = new Set(["id", "sku", "options", "price", "salePrice", "images"]);
  const variants: ProductVariant[] = [];

  for (const item of value) {
    if (!isRecord(item) || !hasOnlyKeys(item, allowedKeys)) return null;

    const id = parseNonEmptyString(item.id, 100);
    const options = parseVariantOptions(item.options);
    if (!id || !options) return null;

    const variant: ProductVariant = { id, options };

    if (item.sku !== undefined) {
      const sku = parseNonEmptyString(item.sku, 100);
      if (!sku) return null;
      variant.sku = sku;
    }

    if (item.price !== undefined) {
      const price = parseMoney(item.price);
      if (!price) return null;
      variant.price = price;
    }

    if (item.salePrice !== undefined) {
      const salePrice = parseMoney(item.salePrice);
      if (!salePrice || !isValidSaleAgainstRegular(salePrice, variant.price)) {
        return null;
      }
      variant.salePrice = salePrice;
    }

    if (item.images !== undefined) {
      const images = parseImages(item.images);
      if (!images) return null;
      variant.images = images;
    }

    variants.push(variant);
  }

  return variants;
}

function parseMaterials(value: unknown): ProductMaterial[] | null {
  if (!Array.isArray(value)) return null;
  const materials: ProductMaterial[] = [];

  for (const item of value) {
    if (!isRecord(item) || !hasOnlyKeys(item, new Set(["name", "compositionPercent"]))) {
      return null;
    }
    const name = parseNonEmptyString(item.name, 120);
    if (!name) return null;

    const material: ProductMaterial = { name };
    if (item.compositionPercent !== undefined) {
      if (
        typeof item.compositionPercent !== "number" ||
        !Number.isFinite(item.compositionPercent) ||
        item.compositionPercent < 0 ||
        item.compositionPercent > 100
      ) {
        return null;
      }
      material.compositionPercent = item.compositionPercent;
    }

    materials.push(material);
  }

  return materials;
}

function parseDimensions(value: unknown): ProductDimensions | null {
  if (
    !isRecord(value) ||
    !hasOnlyKeys(value, new Set(["unit", "length", "width", "height"])) ||
    typeof value.unit !== "string" ||
    !DIMENSION_UNITS.has(value.unit as DimensionUnit)
  ) {
    return null;
  }

  const dimensions: ProductDimensions = { unit: value.unit as DimensionUnit };
  for (const key of ["length", "width", "height"] as const) {
    const dimValue = value[key];
    if (dimValue !== undefined) {
      if (typeof dimValue !== "number" || !Number.isFinite(dimValue) || dimValue < 0) {
        return null;
      }
      dimensions[key] = dimValue;
    }
  }

  return dimensions;
}

function parseSeo(value: unknown): ProductSeoMetadata | null {
  if (!isRecord(value) || !hasOnlyKeys(value, new Set(["title", "description"]))) {
    return null;
  }
  const seo: ProductSeoMetadata = {};

  if (value.title !== undefined) {
    const title = parseOptionalString(value.title, 200);
    if (title === null) return null;
    seo.title = title;
  }

  if (value.description !== undefined) {
    const description = parseOptionalString(value.description, 500);
    if (description === null) return null;
    seo.description = description;
  }

  return seo;
}

function parseCareInstructions(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const instructions: string[] = [];

  for (const item of value) {
    const line = parseNonEmptyString(item, 300);
    if (!line) return null;
    instructions.push(line);
  }

  return instructions;
}

function parseProductFields(
  body: unknown,
  requireAllMandatory: boolean,
): ProductCreateInput | ProductUpdateInput | null {
  if (!isRecord(body) || !hasOnlyKeys(body, PRODUCT_KEYS)) return null;

  const keys = Object.keys(body);
  if (keys.length === 0) return null;

  const parsed: ProductUpdateInput = {};

  if (body.slug !== undefined) {
    if (typeof body.slug !== "string") return null;
    const slug = body.slug.trim().toLowerCase();
    if (!PRODUCT_SLUG_PATTERN.test(slug)) return null;
    parsed.slug = slug;
  } else if (requireAllMandatory) {
    return null;
  }

  if (body.name !== undefined) {
    const name = parseNonEmptyString(body.name, 200);
    if (!name) return null;
    parsed.name = name;
  } else if (requireAllMandatory) {
    return null;
  }

  if (body.category !== undefined) {
    if (
      !isRecord(body.category) ||
      !hasOnlyKeys(body.category, new Set(["slug"])) ||
      typeof body.category.slug !== "string" ||
      !isProductCategorySlug(body.category.slug)
    ) {
      return null;
    }
    parsed.category = { slug: body.category.slug };
  } else if (requireAllMandatory) {
    return null;
  }

  if (body.status !== undefined) {
    if (
      typeof body.status !== "string" ||
      !PRODUCT_STATUSES.has(body.status as ProductStatus)
    ) {
      return null;
    }
    parsed.status = body.status as ProductStatus;
  } else if (requireAllMandatory) {
    return null;
  }

  if (body.detailsStatus !== undefined) {
    if (
      typeof body.detailsStatus !== "string" ||
      !PRODUCT_DETAILS_STATUSES.has(body.detailsStatus as ProductDetailsStatus)
    ) {
      return null;
    }
    parsed.detailsStatus = body.detailsStatus as ProductDetailsStatus;
  }

  if (body.stockQuantity !== undefined) {
    if (body.stockQuantity === null && !requireAllMandatory) {
      parsed.stockQuantity = null;
    } else {
      if (
        typeof body.stockQuantity !== "number" ||
        !Number.isSafeInteger(body.stockQuantity) ||
        body.stockQuantity < 0
      ) {
        return null;
      }
      parsed.stockQuantity = body.stockQuantity;
    }
  }

  if (body.description !== undefined) {
    const description = parseOptionalString(body.description);
    if (description === null) return null;
    parsed.description = description;
  }

  if (body.images !== undefined) {
    const images = parseImages(body.images);
    if (!images) return null;
    parsed.images = images;
  }

  if (body.price !== undefined) {
    if (body.price === null && !requireAllMandatory) {
      parsed.price = null;
    } else {
      const price = parseMoney(body.price);
      if (!price) return null;
      parsed.price = price;
    }
  }

  if (body.salePrice !== undefined) {
    if (body.salePrice === null && !requireAllMandatory) {
      parsed.salePrice = null;
    } else {
      const salePrice = parseMoney(body.salePrice);
      if (!salePrice) return null;
      if (
        (requireAllMandatory || parsed.price !== undefined) &&
        !isValidSaleAgainstRegular(
          salePrice,
          parsed.price === null ? undefined : parsed.price,
        )
      ) {
        return null;
      }
      parsed.salePrice = salePrice;
    }
  }

  if (body.variants !== undefined) {
    const variants = parseVariants(body.variants);
    if (!variants) return null;
    parsed.variants = variants;
  }

  if (body.materials !== undefined) {
    const materials = parseMaterials(body.materials);
    if (!materials) return null;
    parsed.materials = materials;
  }

  if (body.dimensions !== undefined) {
    const dimensions = parseDimensions(body.dimensions);
    if (!dimensions) return null;
    parsed.dimensions = dimensions;
  }

  if (body.careInstructions !== undefined) {
    const careInstructions = parseCareInstructions(body.careInstructions);
    if (!careInstructions) return null;
    parsed.careInstructions = careInstructions;
  }

  if (body.seo !== undefined) {
    const seo = parseSeo(body.seo);
    if (!seo) return null;
    parsed.seo = seo;
  }

  if (
    parsed.detailsStatus === "complete" &&
    (parsed.price === undefined ||
      parsed.price === null ||
      parsed.images === undefined ||
      parsed.images.length === 0)
  ) {
    return null;
  }

  return requireAllMandatory ? (parsed as ProductCreateInput) : parsed;
}

function parseListOptions(
  query: Record<string, unknown>,
  response: Response,
): (AdminProductListOptions & { page: number }) | undefined {
  if (Object.keys(query).some((key) => !ALLOWED_QUERY_PARAMETERS.has(key))) {
    sendError(
      response,
      400,
      "INVALID_QUERY",
      "Only page, limit, category, and status query parameters are supported.",
    );
    return;
  }

  const page = parsePositiveInteger(query.page, DEFAULT_PAGE, Number.MAX_SAFE_INTEGER);
  const limit = parsePositiveInteger(query.limit, DEFAULT_LIMIT, MAX_LIMIT);
  if (!page.valid || !limit.valid) {
    sendError(
      response,
      400,
      "INVALID_PAGINATION",
      `Page must be a positive safe integer and limit must be between 1 and ${MAX_LIMIT}.`,
    );
    return;
  }

  const skip = (page.value - 1) * limit.value;
  if (!Number.isSafeInteger(skip)) {
    sendError(response, 400, "INVALID_PAGINATION", "The requested page is too large.");
    return;
  }

  let category: CategorySlug | undefined;
  if (query.category !== undefined) {
    if (typeof query.category !== "string" || !isProductCategorySlug(query.category)) {
      sendError(response, 400, "INVALID_CATEGORY", "The category query parameter is invalid.");
      return;
    }
    category = query.category;
  }

  let status: ProductStatus | undefined;
  if (query.status !== undefined) {
    if (typeof query.status !== "string" || !PRODUCT_STATUSES.has(query.status as ProductStatus)) {
      sendError(response, 400, "INVALID_STATUS", "The status query parameter is invalid.");
      return;
    }
    status = query.status as ProductStatus;
  }

  return { page: page.value, limit: limit.value, skip, category, status };
}

function isDuplicateKeyError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

function isValidationError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error.name === "ValidationError" || error.name === "StrictModeError")
  );
}

export function createAdminProductsRouter(repository: ProductAdminRepository) {
  const router = Router();

  router.get("/", async (request, response) => {
    const options = parseListOptions(request.query, response);
    if (!options) return;

    const { products, total } = await repository.listAll({
      skip: options.skip,
      limit: options.limit,
      category: options.category,
      status: options.status,
    });

    response.status(200).json({
      products,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        totalPages: Math.ceil(total / options.limit),
      },
    });
  });

  router.get("/:id", async (request, response) => {
    const { id } = request.params;
    if (!isValidProductId(id)) {
      sendError(response, 400, "INVALID_PRODUCT_ID", "The product ID is invalid.");
      return;
    }

    const product = await repository.findById(id);
    if (!product) {
      sendError(response, 404, "PRODUCT_NOT_FOUND", "Product not found.");
      return;
    }

    response.status(200).json({ product });
  });

  router.post("/", async (request, response) => {
    const input = parseProductFields(request.body, true) as ProductCreateInput | null;
    if (!input) {
      sendError(response, 400, "INVALID_PRODUCT", "The product payload is invalid.");
      return;
    }

    try {
      const product = await repository.create(input);
      response.status(201).json({ product });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        sendError(
          response,
          409,
          "DUPLICATE_SLUG",
          "A product with this slug already exists.",
        );
        return;
      }
      if (isValidationError(error)) {
        sendError(response, 400, "INVALID_PRODUCT", "The product payload is invalid.");
        return;
      }
      throw error;
    }
  });

  router.patch("/:id", async (request, response) => {
    const { id } = request.params;
    if (!isValidProductId(id)) {
      sendError(response, 400, "INVALID_PRODUCT_ID", "The product ID is invalid.");
      return;
    }

    const input = parseProductFields(request.body, false) as ProductUpdateInput | null;
    if (!input) {
      sendError(response, 400, "INVALID_PRODUCT", "The product payload is invalid.");
      return;
    }

    try {
      const product = await repository.updateById(id, input);
      if (!product) {
        sendError(response, 404, "PRODUCT_NOT_FOUND", "Product not found.");
        return;
      }
      response.status(200).json({ product });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        sendError(
          response,
          409,
          "DUPLICATE_SLUG",
          "A product with this slug already exists.",
        );
        return;
      }
      if (isValidationError(error)) {
        sendError(response, 400, "INVALID_PRODUCT", "The product payload is invalid.");
        return;
      }
      throw error;
    }
  });

  router.delete("/:id", async (request, response) => {
    const { id } = request.params;
    if (!isValidProductId(id)) {
      sendError(response, 400, "INVALID_PRODUCT_ID", "The product ID is invalid.");
      return;
    }

    const product = await repository.archiveById(id);
    if (!product) {
      sendError(response, 404, "PRODUCT_NOT_FOUND", "Product not found.");
      return;
    }

    response.status(200).json({ product });
  });

  return router;
}
