import express, { type ErrorRequestHandler, type Response } from "express";
import { authRepository } from "./repositories/auth.ts";
import { productReadRepository } from "./repositories/product-read.ts";
import type { AuthRepository } from "./repositories/auth.ts";
import { createProductsRouter } from "./routes/products.ts";
import { createAuthRouter } from "./routes/auth.ts";
import { createAdminRouter } from "./routes/admin.ts";
import type { ProductReadRepository } from "./repositories/product-read.ts";

export interface AppDependencies {
  isDatabaseReady: () => boolean;
  productRepository?: ProductReadRepository;
  authRepository?: AuthRepository;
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
  authRepository: authRepositoryOverride = authRepository,
}: AppDependencies) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "16kb" }));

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

  app.use("/api/auth", createAuthRouter(authRepositoryOverride));
  app.use("/api/admin", createAdminRouter(authRepositoryOverride));
  app.use("/api/products", createProductsRouter(productRepository));

  app.use((_request, response) => {
    sendApiError(response, 404, "NOT_FOUND", "Not found.");
  });

  app.use(errorHandler);

  return app;
}
