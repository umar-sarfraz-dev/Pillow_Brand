import { Router, type Response } from "express";
import {
  categories as productCategories,
  type CategorySlug,
} from "../../../client/app/data/categories.ts";
import { productFilterValues } from "../../../client/app/data/product-filter-options.ts";
import type {
  ActiveProductListOptions,
  ProductReadRepository,
  ProductSortOption,
} from "../repositories/product-read.ts";
import type {
  ProductColor,
  ProductLoft,
  ProductMaterialFilter,
  ProductSize,
  SleeperPosition,
} from "../../../client/app/data/product-filter-options.ts";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;
const PRODUCT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ALLOWED_QUERY_PARAMETERS = new Set([
  "page",
  "limit",
  "category",
  "color",
  "size",
  "sleeperPosition",
  "loft",
  "material",
  "minPrice",
  "maxPrice",
  "currency",
  "q",
  "sort",
]);

type ParsedInteger =
  | { valid: true; value: number }
  | { valid: false };

type ParsedValues<Value extends string> =
  | { valid: true; values: Value[] }
  | { valid: false };

function parsePositiveInteger(
  value: unknown,
  fallback: number,
  max?: number,
): ParsedInteger {
  if (value === undefined) {
    return { valid: true, value: fallback };
  }

  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    return { valid: false };
  }

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || (max !== undefined && parsed > max)) {
    return { valid: false };
  }

  return { valid: true, value: parsed };
}

function sendError(
  response: Response,
  status: number,
  code: string,
  message: string,
) {
  response.status(status).json({ error: { code, message } });
}

function parseAllowedValues<Value extends string>(
  value: unknown,
  allowedValues: readonly Value[],
): ParsedValues<Value> {
  if (value === undefined) return { valid: true, values: [] };
  const entries = Array.isArray(value) ? value : [value];
  if (
    entries.length > allowedValues.length ||
    entries.some(
      (entry) =>
        typeof entry !== "string" ||
        !allowedValues.includes(entry as Value),
    )
  ) {
    return { valid: false };
  }

  return {
    valid: true,
    values: [...new Set(entries as Value[])],
  };
}

function parseNonNegativeInteger(value: unknown): ParsedInteger {
  if (value === undefined) return { valid: false };
  if (typeof value !== "string" || !/^(?:0|[1-9]\d*)$/.test(value)) {
    return { valid: false };
  }
  const parsed = Number(value);
  return Number.isSafeInteger(parsed)
    ? { valid: true, value: parsed }
    : { valid: false };
}

function parseListOptions(
  query: Record<string, unknown>,
  response: Response,
): (ActiveProductListOptions & { page: number }) | undefined {
  if (Object.keys(query).some((key) => !ALLOWED_QUERY_PARAMETERS.has(key))) {
    sendError(
      response,
      400,
      "INVALID_QUERY",
      "One or more product filter query parameters are invalid.",
    );
    return;
  }

  const page = parsePositiveInteger(
    query.page,
    DEFAULT_PAGE,
    Number.MAX_SAFE_INTEGER,
  );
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
    sendError(
      response,
      400,
      "INVALID_PAGINATION",
      "The requested page is too large.",
    );
    return;
  }

  const categories = parseAllowedValues(
    query.category,
    productCategories.map(({ slug }) => slug),
  );
  const colors = parseAllowedValues(query.color, productFilterValues.color);
  const sizes = parseAllowedValues(query.size, productFilterValues.size);
  const sleeperPositions = parseAllowedValues(
    query.sleeperPosition,
    productFilterValues.sleeperPosition,
  );
  const lofts = parseAllowedValues(query.loft, productFilterValues.loft);
  const materials = parseAllowedValues(
    query.material,
    productFilterValues.material,
  );

  if (
    !categories.valid ||
    !colors.valid ||
    !sizes.valid ||
    !sleeperPositions.valid ||
    !lofts.valid ||
    !materials.valid
  ) {
    sendError(
      response,
      400,
      "INVALID_FILTER",
      "One or more product filter values are invalid.",
    );
    return;
  }

  let currency: string | undefined;
  if (query.currency !== undefined) {
    if (typeof query.currency !== "string" || !/^[A-Z]{3}$/.test(query.currency)) {
      sendError(response, 400, "INVALID_CURRENCY", "The currency filter is invalid.");
      return;
    }
    currency = query.currency;
  }

  const minPrice =
    query.minPrice === undefined
      ? undefined
      : parseNonNegativeInteger(query.minPrice);
  const maxPrice =
    query.maxPrice === undefined
      ? undefined
      : parseNonNegativeInteger(query.maxPrice);
  if (
    (minPrice !== undefined && !minPrice.valid) ||
    (maxPrice !== undefined && !maxPrice.valid) ||
    ((minPrice !== undefined || maxPrice !== undefined) && !currency)
  ) {
    sendError(
      response,
      400,
      "INVALID_PRICE_RANGE",
      "Price filters require non-negative integer minor-unit values and a currency.",
    );
    return;
  }
  if (
    minPrice?.valid &&
    maxPrice?.valid &&
    minPrice.value > maxPrice.value
  ) {
    sendError(
      response,
      400,
      "INVALID_PRICE_RANGE",
      "The minimum price must not exceed the maximum price.",
    );
    return;
  }

  let q: string | undefined;
  if (query.q !== undefined) {
    if (typeof query.q !== "string") {
      sendError(response, 400, "INVALID_SEARCH", "The search query is invalid.");
      return;
    }
    const trimmed = query.q.trim().replace(/\s+/g, " ");
    if (trimmed.length > MAX_SEARCH_LENGTH) {
      sendError(
        response,
        400,
        "INVALID_SEARCH",
        `Search query must be at most ${MAX_SEARCH_LENGTH} characters.`,
      );
      return;
    }
    if (trimmed.length > 0) {
      q = trimmed;
    }
  }

  let sort: ProductSortOption | undefined;
  if (query.sort !== undefined && query.sort !== "") {
    if (query.sort !== "name-asc" && query.sort !== "name-desc") {
      sendError(response, 400, "INVALID_SORT", "The sort query parameter is invalid.");
      return;
    }
    sort = query.sort;
  }

  return {
    page: page.value,
    limit: limit.value,
    skip,
    ...(categories.values.length ? { categories: categories.values } : {}),
    ...(colors.values.length ? { colors: colors.values as ProductColor[] } : {}),
    ...(sizes.values.length ? { sizes: sizes.values as ProductSize[] } : {}),
    ...(sleeperPositions.values.length
      ? { sleeperPositions: sleeperPositions.values as SleeperPosition[] }
      : {}),
    ...(lofts.values.length ? { lofts: lofts.values as ProductLoft[] } : {}),
    ...(materials.values.length
      ? { materials: materials.values as ProductMaterialFilter[] }
      : {}),
    ...(minPrice?.valid ? { minPriceMinor: minPrice.value } : {}),
    ...(maxPrice?.valid ? { maxPriceMinor: maxPrice.value } : {}),
    ...(currency ? { currency } : {}),
    q,
    sort,
  };
}

export function createProductsRouter(repository: ProductReadRepository) {
  const router = Router();

  router.get("/facets", async (request, response) => {
    const options = parseListOptions(request.query, response);
    if (!options) return;

    const {
      categories,
      colors,
      sizes,
      sleeperPositions,
      lofts,
      materials,
      minPriceMinor,
      maxPriceMinor,
      currency,
      q,
    } = options;
    const facets = await repository.getFacets({
      ...(categories ? { categories } : {}),
      ...(colors ? { colors } : {}),
      ...(sizes ? { sizes } : {}),
      ...(sleeperPositions ? { sleeperPositions } : {}),
      ...(lofts ? { lofts } : {}),
      ...(materials ? { materials } : {}),
      ...(minPriceMinor !== undefined ? { minPriceMinor } : {}),
      ...(maxPriceMinor !== undefined ? { maxPriceMinor } : {}),
      ...(currency ? { currency } : {}),
      ...(q !== undefined ? { q } : {}),
    });

    response.status(200).json({ facets });
  });

  router.get("/", async (request, response) => {
    const options = parseListOptions(
      request.query,
      response,
    );
    if (!options) return;

    const { products, total } = await repository.listActive({
      skip: options.skip,
      limit: options.limit,
      ...(options.categories ? { categories: options.categories } : {}),
      ...(options.colors ? { colors: options.colors } : {}),
      ...(options.sizes ? { sizes: options.sizes } : {}),
      ...(options.sleeperPositions
        ? { sleeperPositions: options.sleeperPositions }
        : {}),
      ...(options.lofts ? { lofts: options.lofts } : {}),
      ...(options.materials ? { materials: options.materials } : {}),
      ...(options.minPriceMinor !== undefined
        ? { minPriceMinor: options.minPriceMinor }
        : {}),
      ...(options.maxPriceMinor !== undefined
        ? { maxPriceMinor: options.maxPriceMinor }
        : {}),
      ...(options.currency ? { currency: options.currency } : {}),
      ...(options.q !== undefined ? { q: options.q } : {}),
      ...(options.sort !== undefined ? { sort: options.sort } : {}),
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

  router.get("/:slug", async (request, response) => {
    const { slug } = request.params;
    if (!PRODUCT_SLUG_PATTERN.test(slug)) {
      sendError(response, 400, "INVALID_SLUG", "The product slug is invalid.");
      return;
    }

    const product = await repository.findActiveBySlug(slug);
    if (!product) {
      sendError(response, 404, "PRODUCT_NOT_FOUND", "Product not found.");
      return;
    }

    response.status(200).json({ product });
  });

  return router;
}
