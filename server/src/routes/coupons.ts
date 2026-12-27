import { Router, type Response } from "express";
import { recordAdminAudit } from "../models/audit-log.ts";
import type { CouponRepository, CreateCouponInput } from "../repositories/coupon.ts";

const COUPON_CODE_PATTERN = /^[A-Z0-9_-]{3,32}$/;

function sendCouponError(
  response: Response,
  status: number,
  code: string,
  message: string,
) {
  response.status(status).json({ error: { code, message } });
}

export function createPublicCouponsRouter(repository: CouponRepository) {
  const router = Router();

  router.post("/validate", async (request, response, next) => {
    try {
      const body =
        typeof request.body === "object" && request.body !== null
          ? (request.body as Record<string, unknown>)
          : {};
      const code =
        typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
      const subtotalMinor = Number(body.subtotalMinor);

      if (!COUPON_CODE_PATTERN.test(code)) {
        sendCouponError(response, 400, "INVALID_COUPON", "Enter a valid promo code.");
        return;
      }
      if (!Number.isSafeInteger(subtotalMinor) || subtotalMinor < 0) {
        sendCouponError(response, 400, "INVALID_SUBTOTAL", "Invalid order subtotal.");
        return;
      }

      const result = await repository.validateForSubtotal(code, subtotalMinor);
      if (!result.ok) {
        sendCouponError(response, 400, "COUPON_REJECTED", result.message);
        return;
      }

      response.status(200).json({ coupon: result });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

export function createAdminCouponsRouter(repository: CouponRepository) {
  const router = Router();

  router.get("/", async (_request, response, next) => {
    try {
      const coupons = await repository.listAll();
      response.status(200).json({ coupons });
    } catch (error) {
      next(error);
    }
  });

  router.post("/", async (request, response, next) => {
    try {
      const body =
        typeof request.body === "object" && request.body !== null
          ? (request.body as Record<string, unknown>)
          : {};

      const code =
        typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
      const discountType =
        body.discountType === "percentage" || body.discountType === "fixed"
          ? body.discountType
          : null;
      const discountValue = Number(body.discountValue);
      const minOrderMinor =
        body.minOrderMinor === undefined || body.minOrderMinor === ""
          ? 0
          : Number(body.minOrderMinor);
      const maxUses =
        body.maxUses === undefined || body.maxUses === "" || body.maxUses === null
          ? undefined
          : Number(body.maxUses);
      const expiresAtRaw =
        typeof body.expiresAt === "string" ? body.expiresAt.trim() : "";
      const active = body.active !== false;

      if (!COUPON_CODE_PATTERN.test(code)) {
        sendCouponError(
          response,
          400,
          "INVALID_COUPON",
          "Coupon code must be 3-32 uppercase letters, numbers, dashes, or underscores.",
        );
        return;
      }
      if (!discountType) {
        sendCouponError(response, 400, "INVALID_COUPON", "Select percentage or fixed discount.");
        return;
      }
      if (!Number.isSafeInteger(discountValue) || discountValue < 1) {
        sendCouponError(response, 400, "INVALID_COUPON", "Discount value must be a positive integer.");
        return;
      }
      if (discountType === "percentage" && discountValue > 90) {
        sendCouponError(response, 400, "INVALID_COUPON", "Percentage discount cannot exceed 90%.");
        return;
      }
      if (!Number.isSafeInteger(minOrderMinor) || minOrderMinor < 0) {
        sendCouponError(response, 400, "INVALID_COUPON", "Minimum order amount must be non-negative.");
        return;
      }
      if (
        maxUses !== undefined &&
        (!Number.isSafeInteger(maxUses) || maxUses < 1)
      ) {
        sendCouponError(response, 400, "INVALID_COUPON", "Max uses must be a positive whole number.");
        return;
      }

      let expiresAt: Date | undefined;
      if (expiresAtRaw) {
        const parsedDate = new Date(expiresAtRaw);
        if (Number.isNaN(parsedDate.getTime())) {
          sendCouponError(response, 400, "INVALID_COUPON", "Invalid expiry date.");
          return;
        }
        expiresAt = parsedDate;
      }

      const input: CreateCouponInput = {
        code,
        discountType,
        discountValue,
        minOrderMinor,
        ...(maxUses !== undefined ? { maxUses } : {}),
        ...(expiresAt ? { expiresAt } : {}),
        active,
      };

      const result = await repository.create(input);
      if (!result.ok) {
        sendCouponError(response, result.status, result.code, result.message);
        return;
      }

      await recordAdminAudit({
        actor: request.authenticatedUser,
        action: "coupon.create",
        targetType: "coupon",
        targetId: result.coupon.code,
      });

      response.status(201).json({ coupon: result.coupon });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:id", async (request, response, next) => {
    try {
      const body =
        typeof request.body === "object" && request.body !== null
          ? (request.body as Record<string, unknown>)
          : {};
      const active = Boolean(body.active);
      const updated = await repository.setActive(
        String(request.params.id ?? ""),
        active,
      );
      if (!updated) {
        sendCouponError(response, 404, "COUPON_NOT_FOUND", "Coupon not found.");
        return;
      }
      response.status(200).json({ coupon: updated });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/:id", async (request, response, next) => {
    try {
      const deleted = await repository.deleteById(
        String(request.params.id ?? ""),
      );
      if (!deleted) {
        sendCouponError(response, 404, "COUPON_NOT_FOUND", "Coupon not found.");
        return;
      }
      await recordAdminAudit({
        actor: request.authenticatedUser,
        action: "coupon.delete",
        targetType: "coupon",
        targetId: String(request.params.id ?? ""),
      });
      response.status(200).json({ deleted: true });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
