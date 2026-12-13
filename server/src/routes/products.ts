import { Router, type Response } from "express";
import type { CategorySlug } from "../../../client/app/data/categories.ts";
import { isProductCategorySlug } from "../models/product.ts";
import type {
  ActiveProductListOptions,
  ProductReadRepository,
} from "../repositories/product-read.ts";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const PRODUCT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ALLOWED_QUERY_PARAMETERS = new Set(["page", "limit", "category"]);

type ParsedInteger =
  | { valid: true; value: number }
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

function parseListOptions(
  query: Record<string, unknown>,
  response: Response,
): (ActiveProductListOptions & { page: number }) | undefined {
  if (Object.keys(query).some((key) => !ALLOWED_QUERY_PARAMETERS.has(key))) {
    sendError(
      response,
      400,
      "INVALID_QUERY",
      "Only page, limit, and category query parameters are supported.",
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

  let category: CategorySlug | undefined;
  if (query.category !== undefined) {
    if (
      typeof query.category !== "string" ||
      !isProductCategorySlug(query.category)
    ) {
      sendError(
        response,
        400,
        "INVALID_CATEGORY",
        "The category query parameter is invalid.",
      );
      return;
    }

    category = query.category;
  }

  return { page: page.value, limit: limit.value, skip, category };
}

export function createProductsRouter(repository: ProductReadRepository) {
  const router = Router();

  router.get("/", async (request, response) => {
    const options = parseListOptions(
      request.query,
      response,
    );
    if (!options) return;

    const { products, total } = await repository.listActive({
      skip: options.skip,
      limit: options.limit,
      category: options.category,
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
