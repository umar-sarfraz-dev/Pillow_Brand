import express, { type ErrorRequestHandler, type Response } from "express";
import { authRepository } from "./repositories/auth.ts";
import { categoryAdminRepository } from "./repositories/category-admin.ts";
import { couponRepository } from "./repositories/coupon.ts";
import { orderRepository } from "./repositories/order.ts";
import { orderAdminRepository } from "./repositories/order-admin.ts";
import { productAdminRepository } from "./repositories/product-admin.ts";
import { productReadRepository } from "./repositories/product-read.ts";
import { productSampleReadRepository } from "./repositories/product-sample-read.ts";
import type { AuthRepository } from "./repositories/auth.ts";
import type { CategoryAdminRepository } from "./repositories/category-admin.ts";
import type { CouponRepository } from "./repositories/coupon.ts";
import type { OrderRepository } from "./repositories/order.ts";
import type { OrderAdminRepository } from "./repositories/order-admin.ts";
import type { ProductAdminRepository } from "./repositories/product-admin.ts";
import type { ProductSampleReadRepository } from "./repositories/product-sample-read.ts";
import { createProductsRouter } from "./routes/products.ts";
import { createProductSamplesRouter } from "./routes/product-samples.ts";
import { createAuthRouter } from "./routes/auth.ts";
import { createAdminRouter } from "./routes/admin.ts";
import { createOrdersRouter } from "./routes/orders.ts";
import { createPublicCouponsRouter } from "./routes/coupons.ts";
import { createRateLimiter } from "./middleware/rate-limit.ts";
import {
  createStrictCorsMiddleware,
  sanitizeMongoInput,
} from "./middleware/security.ts";
import { CategoryModel } from "./models/category.ts";
import { categories as defaultCategories } from "../../client/app/data/categories.ts";
import type { ProductReadRepository } from "./repositories/product-read.ts";

export interface AppDependencies {
  isDatabaseReady: () => boolean;
  productRepository?: ProductReadRepository;
  productSampleRepository?: ProductSampleReadRepository;
  adminProductRepository?: ProductAdminRepository;
  adminOrderRepository?: OrderAdminRepository;
  adminCategoryRepository?: CategoryAdminRepository;
  couponRepository?: CouponRepository;
  authRepository?: AuthRepository;
  orderRepository?: OrderRepository;
  isDevelopment?: boolean;
}

function sendApiError(
  response: Response,
  status: number,
  code: string,
  message: string,
) {
  response.status(status).json({ error: { code, message } });
}

const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    error.type === "entity.parse.failed"
  ) {
    sendApiError(response, 400, "INVALID_JSON", "The request body is not valid JSON.");
    return;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    error.type === "entity.too.large"
  ) {
    sendApiError(response, 413, "PAYLOAD_TOO_LARGE", "The request body is too large.");
    return;
  }

  const errorName = error instanceof Error ? error.name : "UnknownError";
  console.error(`API request failed (${errorName}).`);
  sendApiError(
    response,
    500,
    "INTERNAL_SERVER_ERROR",
    "An unexpected error occurred.",
  );
};

export function createApp({
  isDatabaseReady,
  productRepository = productReadRepository,
  productSampleRepository = productSampleReadRepository,
  adminProductRepository = productAdminRepository,
  adminOrderRepository = orderAdminRepository,
  adminCategoryRepository = categoryAdminRepository,
  couponRepository: couponRepositoryOverride = couponRepository,
  authRepository: authRepositoryOverride = authRepository,
  orderRepository: orderRepositoryOverride = orderRepository,
  isDevelopment = false,
}: AppDependencies) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use((_request, response, next) => {
    response.set("X-Content-Type-Options", "nosniff");
    response.set("X-Frame-Options", "DENY");
    response.set("Referrer-Policy", "strict-origin-when-cross-origin");
    response.set(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=()",
    );
    response.set(
      "Content-Security-Policy",
      "default-src 'none'; frame-ancestors 'none'",
    );
    if (process.env.NODE_ENV === "production") {
      response.set(
        "Strict-Transport-Security",
        "max-age=63072000; includeSubDomains; preload",
      );
    }
    next();
  });
  app.use(createStrictCorsMiddleware());
  app.use(express.json({ limit: "16kb" }));
  app.use(sanitizeMongoInput);

  const authRateLimit = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 30,
    message: "Too many authentication attempts. Please wait a minute.",
  });
  const checkoutRateLimit = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 25,
    message: "Too many checkout requests. Please wait a minute.",
  });
  const publicApiRateLimit = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 120,
    message: "Too many requests. Please slow down.",
  });
  const adminRateLimit = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 60,
    message: "Too many admin requests. Please wait a moment.",
  });

  app.get("/api/health/live", (_request, response) => {
    response.status(200).json({ status: "ok" });
  });

  app.get("/api/health/ready", (_request, response) => {
    if (!isDatabaseReady()) {
      response.status(503).json({ status: "not_ready" });
      return;
    }

    response.status(200).json({ status: "ready" });
  });

  app.use("/api/auth", authRateLimit, createAuthRouter(authRepositoryOverride));
  app.use(
    "/api/admin",
    adminRateLimit,
    createAdminRouter(
      authRepositoryOverride,
      adminProductRepository,
      adminOrderRepository,
      adminCategoryRepository,
      couponRepositoryOverride,
    ),
  );
  app.use("/api/products", publicApiRateLimit, createProductsRouter(productRepository));
  app.get("/api/categories", publicApiRateLimit, async (_request, response, next) => {
    try {
      const docs = await CategoryModel.find({ visible: true })
        .sort({ sortOrder: 1, name: 1 })
        .exec();
      if (docs.length === 0) {
        response.status(200).json({ categories: defaultCategories });
        return;
      }
      response.status(200).json({
        categories: docs.map((doc) => ({
          slug: doc.slug,
          name: doc.name,
          description: doc.description,
          image: doc.image ?? "/images/optimized/pillows-lifestyle.webp",
          imageAlt: doc.imageAlt ?? doc.name,
        })),
      });
    } catch (error) {
      next(error);
    }
  });
  app.use(
    "/api/orders",
    checkoutRateLimit,
    createOrdersRouter(orderRepositoryOverride, authRepositoryOverride),
  );
  app.use(
    "/api/coupons",
    checkoutRateLimit,
    createPublicCouponsRouter(couponRepositoryOverride),
  );
  if (isDevelopment) {
    app.use(
      "/api/dev/product-samples",
      createProductSamplesRouter(productSampleRepository),
    );
  }

  app.use((_request, response) => {
    sendApiError(response, 404, "NOT_FOUND", "Not found.");
  });

  app.use(errorHandler);

  return app;
}
