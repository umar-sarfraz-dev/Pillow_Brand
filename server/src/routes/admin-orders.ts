import { Router, type Response } from "express";
import { recordAdminAudit } from "../models/audit-log.ts";
import {
  ALLOWED_FULFILMENT_STATUSES,
  ALLOWED_PAYMENT_STATUSES,
  type FulfilmentStatus,
  type OrderAdminRepository,
  type PaymentStatus,
} from "../repositories/order-admin.ts";

const ORDER_NUMBER_PATTERN = /^PLW-\d{8}-[A-Z0-9]{6}$/i;

function sendAdminOrderError(
  response: Response,
  status: number,
  code: string,
  message: string,
) {
  response.status(status).json({ error: { code, message } });
}

export function createAdminOrdersRouter(repository: OrderAdminRepository) {
  const router = Router();

  router.get("/", async (request, response, next) => {
    try {
      const rawPage = Number(request.query.page ?? "1");
      const rawLimit = Number(request.query.limit ?? "50");
      const page =
        Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
      const limit =
        Number.isSafeInteger(rawLimit) && rawLimit > 0 && rawLimit <= 100
          ? rawLimit
          : 50;

      const rawStatus =
        typeof request.query.status === "string"
          ? request.query.status.trim()
          : "";
      const fulfilmentStatus = ALLOWED_FULFILMENT_STATUSES.includes(
        rawStatus as FulfilmentStatus,
      )
        ? (rawStatus as FulfilmentStatus)
        : undefined;

      const q =
        typeof request.query.q === "string"
          ? request.query.q.trim().slice(0, 80)
          : "";

      const result = await repository.listAll({
        page,
        limit,
        ...(fulfilmentStatus ? { fulfilmentStatus } : {}),
        ...(q ? { q } : {}),
      });

      response.status(200).json(result);
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:orderNumber/status", async (request, response, next) => {
    try {
      const orderNumber = String(request.params.orderNumber ?? "").trim();
      if (!ORDER_NUMBER_PATTERN.test(orderNumber)) {
        sendAdminOrderError(
          response,
          400,
          "INVALID_ORDER_NUMBER",
          "Invalid order number.",
        );
        return;
      }

      const body =
        typeof request.body === "object" && request.body !== null
          ? (request.body as Record<string, unknown>)
          : {};

      const fulfilmentStatus =
        typeof body.fulfilmentStatus === "string"
          ? body.fulfilmentStatus.trim()
          : undefined;
      const paymentStatus =
        typeof body.paymentStatus === "string"
          ? body.paymentStatus.trim()
          : undefined;

      if (
        fulfilmentStatus !== undefined &&
        !ALLOWED_FULFILMENT_STATUSES.includes(
          fulfilmentStatus as FulfilmentStatus,
        )
      ) {
        sendAdminOrderError(
          response,
          400,
          "INVALID_FULFILMENT_STATUS",
          "Unsupported fulfilment status.",
        );
        return;
      }

      if (
        paymentStatus !== undefined &&
        !ALLOWED_PAYMENT_STATUSES.includes(paymentStatus as PaymentStatus)
      ) {
        sendAdminOrderError(
          response,
          400,
          "INVALID_PAYMENT_STATUS",
          "Unsupported payment status.",
        );
        return;
      }

      if (!fulfilmentStatus && !paymentStatus) {
        sendAdminOrderError(
          response,
          400,
          "MISSING_STATUS_UPDATE",
          "Provide a fulfilment or payment status to update.",
        );
        return;
      }

      const updated = await repository.updateStatus(orderNumber, {
        ...(fulfilmentStatus
          ? { fulfilmentStatus: fulfilmentStatus as FulfilmentStatus }
          : {}),
        ...(paymentStatus
          ? { paymentStatus: paymentStatus as PaymentStatus }
          : {}),
      });

      if (!updated) {
        sendAdminOrderError(
          response,
          404,
          "ORDER_NOT_FOUND",
          "Order not found.",
        );
        return;
      }

      await recordAdminAudit({
        actor: request.authenticatedUser,
        action: "order.status.update",
        targetType: "order",
        targetId: updated.orderNumber,
        details: {
          fulfilmentStatus: updated.fulfilmentStatus,
          paymentStatus: updated.paymentStatus,
        },
      });

      response.status(200).json({ order: updated });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
