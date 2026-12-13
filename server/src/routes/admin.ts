import { Router } from "express";
import { authorizeRoles } from "../middleware/authorize-roles.ts";
import { requireAuthentication } from "../middleware/require-authentication.ts";
import { authRepository } from "../repositories/auth.ts";
import type { AuthRepository } from "../repositories/auth.ts";

export function createAdminRouter(repository: AuthRepository = authRepository) {
  const router = Router();
  router.use((_request, response, next) => {
    response.set("Cache-Control", "no-store");
    next();
  });

  router.get(
    "/access",
    requireAuthentication(repository),
    authorizeRoles("admin"),
    (_request, response) => {
      response.status(200).json({ access: "granted" });
    },
  );

  return router;
}
