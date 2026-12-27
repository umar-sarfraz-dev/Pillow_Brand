import type { RequestHandler } from "express";

const PRODUCTION_ALLOWED_ORIGINS = ["https://pillow-brand.vercel.app"];
const DEV_ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

function getAllowedOrigins() {
  const configured = (process.env.CORS_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const base =
    process.env.NODE_ENV === "production"
      ? PRODUCTION_ALLOWED_ORIGINS
      : [...PRODUCTION_ALLOWED_ORIGINS, ...DEV_ALLOWED_ORIGINS];
  return new Set([...base, ...configured]);
}

function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(
      value as Record<string, unknown>,
    )) {
      if (key.startsWith("$") || key.includes(".")) {
        continue;
      }
      clean[key] = sanitizeValue(entry);
    }
    return clean;
  }
  return value;
}

export const sanitizeMongoInput: RequestHandler = (request, _response, next) => {
  if (request.body && typeof request.body === "object") {
    request.body = sanitizeValue(request.body);
  }
  next();
};

export function createStrictCorsMiddleware(
  allowedOrigins: Set<string> = getAllowedOrigins(),
): RequestHandler {
  return (request, response, next) => {
    const origin = request.headers.origin;
    if (!origin) {
      next();
      return;
    }

    if (!allowedOrigins.has(origin)) {
      response.status(403).json({
        error: {
          code: "FORBIDDEN_ORIGIN",
          message: "Origin is not permitted.",
        },
      });
      return;
    }

    response.set("Access-Control-Allow-Origin", origin);
    response.set("Vary", "Origin");
    response.set("Access-Control-Allow-Credentials", "true");
    response.set(
      "Access-Control-Allow-Methods",
      "GET, POST, PATCH, DELETE, OPTIONS",
    );
    response.set(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization",
    );

    if (request.method === "OPTIONS") {
      response.status(204).end();
      return;
    }

    next();
  };
}
