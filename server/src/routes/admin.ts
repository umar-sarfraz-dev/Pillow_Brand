import { Router } from "express";
import { authorizeRoles } from "../middleware/authorize-roles.ts";
import { requireAuthentication } from "../middleware/require-authentication.ts";
import { authRepository } from "../repositories/auth.ts";
import type { AuthRepository } from "../repositories/auth.ts";
import { productAdminRepository } from "../repositories/product-admin.ts";
import type { ProductAdminRepository } from "../repositories/product-admin.ts";
import { createAdminProductsRouter } from "./admin-products.ts";

export function createAdminRouter(
  repository: AuthRepository = authRepository,
  adminProductRepository: ProductAdminRepository = productAdminRepository,
) {
  const router = Router();
  router.use((_request, response, next) => {
    response.set("Cache-Control", "no-store");
    next();
  });

  const requireAdmin = [
    requireAuthentication(repository),
    authorizeRoles("admin"),
  ] as const;

  router.get("/access", ...requireAdmin, (_request, response) => {
    response.status(200).json({ access: "granted" });
  });

  router.use(
    "/products",
    ...requireAdmin,
    createAdminProductsRouter(adminProductRepository),
  );

  return router;
}
