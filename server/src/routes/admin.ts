import { Router } from "express";
import { authorizeRoles } from "../middleware/authorize-roles.ts";
import { requireAuthentication } from "../middleware/require-authentication.ts";
import { authRepository } from "../repositories/auth.ts";
import type { AuthRepository } from "../repositories/auth.ts";
import { categoryAdminRepository } from "../repositories/category-admin.ts";
import type { CategoryAdminRepository } from "../repositories/category-admin.ts";
import { couponRepository } from "../repositories/coupon.ts";
import type { CouponRepository } from "../repositories/coupon.ts";
import { orderAdminRepository } from "../repositories/order-admin.ts";
import type { OrderAdminRepository } from "../repositories/order-admin.ts";
import { productAdminRepository } from "../repositories/product-admin.ts";
import type { ProductAdminRepository } from "../repositories/product-admin.ts";
import { createAdminCategoriesRouter } from "./admin-categories.ts";
import { createAdminOrdersRouter } from "./admin-orders.ts";
import { createAdminProductsRouter } from "./admin-products.ts";
import { createAdminCouponsRouter } from "./coupons.ts";

export function createAdminRouter(
  repository: AuthRepository = authRepository,
  adminProductRepository: ProductAdminRepository = productAdminRepository,
  adminOrderRepository: OrderAdminRepository = orderAdminRepository,
  adminCategoryRepository: CategoryAdminRepository = categoryAdminRepository,
  adminCouponRepository: CouponRepository = couponRepository,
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

  router.use(
    "/orders",
    ...requireAdmin,
    createAdminOrdersRouter(adminOrderRepository),
  );

  router.use(
    "/categories",
    ...requireAdmin,
    createAdminCategoriesRouter(adminCategoryRepository),
  );

  router.use(
    "/coupons",
    ...requireAdmin,
    createAdminCouponsRouter(adminCouponRepository),
  );

  return router;
}
