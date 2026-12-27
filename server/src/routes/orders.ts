import { Router, type Response } from "express";
import { requireAuthentication } from "../middleware/require-authentication.ts";
import { authRepository, type AuthRepository } from "../repositories/auth.ts";
import { readSessionToken } from "../security/session-cookie.ts";
import type {
  CreateOrderInput,
  CreateOrderItemInput,
  OrderRepository,
} from "../repositories/order.ts";

const ORDER_NUMBER_PATTERN = /^PLW-\d{8}-[A-Z0-9]{6}$/i;
const PRODUCT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sendOrderError(
  response: Response,
  status: number,
  code: string,
  message: string,
) {
  response.status(status).json({ error: { code, message } });
}

function getTrimmedString(value: unknown, maxLength: number) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

export function validateCreateOrderBody(
  body: unknown,
): { ok: true; input: CreateOrderInput } | { ok: false; message: string } {
  if (typeof body !== "object" || body === null) {
    return { ok: false, message: "Invalid order request payload." };
  }

  const record = body as Record<string, unknown>;
  const rawCustomer = record.customer;
  if (typeof rawCustomer !== "object" || rawCustomer === null) {
    return { ok: false, message: "Customer delivery details are required." };
  }

  const c = rawCustomer as Record<string, unknown>;
  const fullName = getTrimmedString(c.fullName, 120);
  const phone = getTrimmedString(c.phone, 30);
  const email = getTrimmedString(c.email, 254).toLowerCase();
  const address = getTrimmedString(c.address, 300);
  const city = getTrimmedString(c.city, 80);
  const notes = getTrimmedString(c.notes, 500);

  if (fullName.length < 2) {
    return { ok: false, message: "Please enter your full name." };
  }
  if (phone.length < 7) {
    return { ok: false, message: "Please enter a valid contact phone number." };
  }
  if (email && !EMAIL_PATTERN.test(email)) {
    return { ok: false, message: "Please enter a valid email address." };
  }
  if (address.length < 5) {
    return { ok: false, message: "Please enter a complete delivery address." };
  }
  if (city.length < 2) {
    return { ok: false, message: "Please enter your delivery city." };
  }

  if (!Array.isArray(record.items) || record.items.length === 0) {
    return { ok: false, message: "Your cart is empty." };
  }
  if (record.items.length > 50) {
    return { ok: false, message: "Too many distinct items in a single order." };
  }

  const items: CreateOrderItemInput[] = [];
  for (const rawItem of record.items) {
    if (typeof rawItem !== "object" || rawItem === null) {
      return { ok: false, message: "Each order item must be valid." };
    }
    const itemRecord = rawItem as Record<string, unknown>;
    const slug = getTrimmedString(itemRecord.slug, 140).toLowerCase();
    const variantId = getTrimmedString(itemRecord.variantId, 80);
    const quantity = Number(itemRecord.quantity);

    if (!PRODUCT_SLUG_PATTERN.test(slug)) {
      return { ok: false, message: "Invalid product identifier in cart." };
    }
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
      return {
        ok: false,
        message: "Item quantity must be between 1 and 99.",
      };
    }

    items.push({
      slug,
      ...(variantId ? { variantId } : {}),
      quantity,
    });
  }

  const couponCode = getTrimmedString(record.couponCode, 32).toUpperCase();

  return {
    ok: true,
    input: {
      customer: {
        fullName,
        phone,
        ...(email ? { email } : {}),
        address,
        city,
        ...(notes ? { notes } : {}),
      },
      items,
      ...(couponCode ? { couponCode } : {}),
    },
  };
}

export function createOrdersRouter(
  repository: OrderRepository,
  authRepo: AuthRepository = authRepository,
) {
  const router = Router();

  router.get(
    "/mine",
    requireAuthentication(authRepo),
    async (request, response, next) => {
      try {
        const userId = request.authenticatedUser?.id ?? "";
        const orders = await repository.findByCustomerUserId(userId);
        response.status(200).json({ orders });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post("/", async (request, response, next) => {
    try {
      const sessionToken = readSessionToken(request.headers.cookie);
      const sessionUser = sessionToken
        ? await authRepo.findUserBySessionToken(sessionToken)
        : null;
      if (sessionUser?.role === "admin") {
        sendOrderError(
          response,
          403,
          "ADMIN_CHECKOUT_BLOCKED",
          "Administrator accounts cannot place customer orders. Sign out or use a customer account to purchase.",
        );
        return;
      }

      const parsed = validateCreateOrderBody(request.body);
      if (!parsed.ok) {
        sendOrderError(response, 400, "INVALID_ORDER", parsed.message);
        return;
      }

      const result = await repository.createOrder({
        ...parsed.input,
        ...(sessionUser?.role === "customer"
          ? { customerUserId: sessionUser.id }
          : {}),
      });
      if (!result.ok) {
        sendOrderError(response, result.status, result.code, result.message);
        return;
      }

      response.status(201).json({
        order: result.order,
        viewToken: result.viewToken,
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/:orderNumber", async (request, response, next) => {
    try {
      const orderNumber = String(request.params.orderNumber ?? "").trim();
      if (!ORDER_NUMBER_PATTERN.test(orderNumber)) {
        sendOrderError(response, 400, "INVALID_ORDER_NUMBER", "Invalid order number.");
        return;
      }

      const sessionToken = readSessionToken(request.headers.cookie);
      const sessionUser = sessionToken
        ? await authRepo.findUserBySessionToken(sessionToken)
        : null;
      const customerUserId =
        sessionUser?.role === "customer" ? sessionUser.id : undefined;

      const queryToken =
        typeof request.query.token === "string" ? request.query.token.trim() : "";
      const headerToken =
        typeof request.headers["x-order-token"] === "string"
          ? request.headers["x-order-token"].trim()
          : "";
      const viewToken = queryToken || headerToken || undefined;

      if (!customerUserId && !viewToken) {
        sendOrderError(response, 404, "ORDER_NOT_FOUND", "Order not found.");
        return;
      }

      const order = await repository.findAuthorizedOrder(orderNumber, {
        userId: customerUserId,
        viewToken,
      });
      if (!order) {
        sendOrderError(response, 404, "ORDER_NOT_FOUND", "Order not found.");
        return;
      }

      response.status(200).json({ order });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
