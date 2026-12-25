import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { createApp } from "../app.ts";
import type { AuthRepository } from "../repositories/auth.ts";
import type { OrderAdminRepository } from "../repositories/order-admin.ts";
import type { PublicOrderSummary } from "../repositories/order.ts";

const ADMIN_USER = {
  id: "admin-1",
  name: "Admin",
  email: "admin@example.com",
  role: "admin" as const,
};

const SAMPLE_ORDER: PublicOrderSummary = {
  orderNumber: "PLW-20261225-A1B2C3",
  createdAt: "2026-12-25T12:00:00.000Z",
  customer: {
    fullName: "Ayesha Khan",
    phone: "03001234567",
    address: "House 5, DHA Phase 6",
    city: "Lahore",
  },
  items: [
    {
      productId: "prod-1",
      slug: "pillow-product-shot",
      name: "Pillow",
      unitPriceMinor: 125000,
      currency: "PKR",
      quantity: 1,
      lineTotalMinor: 125000,
    },
  ],
  subtotalMinor: 125000,
  shippingMinor: 0,
  totalMinor: 125000,
  currency: "PKR",
  paymentMethod: "cod",
  paymentStatus: "pending",
  fulfilmentStatus: "pending",
};

const SESSION_TOKEN = "A".repeat(43);

function createAuthRepo(): AuthRepository {
  return {
    async findUserBySessionToken(token) {
      return token === SESSION_TOKEN ? ADMIN_USER : null;
    },
    async findUserByEmail() {
      return null;
    },
    async createCustomer() {
      throw new Error("Unused");
    },
    async createSession() {
      throw new Error("Unused");
    },
    async revokeSessionByToken() {},
  };
}

async function withServer(
  orderAdminRepository: OrderAdminRepository,
  fn: (baseUrl: string) => Promise<void>,
) {
  const app = createApp({
    isDatabaseReady: () => true,
    authRepository: createAuthRepo(),
    adminOrderRepository: orderAdminRepository,
  });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;

  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    server.close();
    await once(server, "close");
  }
}

test("admin orders requires authentication and lists/updates orders safely", async () => {
  const repo: OrderAdminRepository = {
    async listAll() {
      return {
        orders: [SAMPLE_ORDER],
        pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
        summary: {
          totalOrders: 1,
          pendingCount: 1,
          completedCount: 0,
          totalValueMinor: 125000,
          currency: "PKR",
        },
      };
    },
    async updateStatus(orderNumber, updates) {
      if (orderNumber !== SAMPLE_ORDER.orderNumber) return null;
      return {
        ...SAMPLE_ORDER,
        fulfilmentStatus: updates.fulfilmentStatus ?? SAMPLE_ORDER.fulfilmentStatus,
        paymentStatus: updates.paymentStatus ?? SAMPLE_ORDER.paymentStatus,
      };
    },
  };

  await withServer(repo, async (baseUrl) => {
    const unauth = await fetch(`${baseUrl}/api/admin/orders`);
    assert.equal(unauth.status, 401);

    const listRes = await fetch(`${baseUrl}/api/admin/orders`, {
      headers: { Cookie: `pillow_session=${SESSION_TOKEN}` },
    });
    assert.equal(listRes.status, 200);
    const listJson = (await listRes.json()) as { orders: PublicOrderSummary[] };
    assert.equal(listJson.orders.length, 1);

    const badStatus = await fetch(
      `${baseUrl}/api/admin/orders/${SAMPLE_ORDER.orderNumber}/status`,
      {
        method: "PATCH",
        headers: {
          Cookie: `pillow_session=${SESSION_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ fulfilmentStatus: "shipped_invalid" }),
      },
    );
    assert.equal(badStatus.status, 400);

    const updateRes = await fetch(
      `${baseUrl}/api/admin/orders/${SAMPLE_ORDER.orderNumber}/status`,
      {
        method: "PATCH",
        headers: {
          Cookie: `pillow_session=${SESSION_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fulfilmentStatus: "confirmed",
          paymentStatus: "paid",
        }),
      },
    );
    assert.equal(updateRes.status, 200);
    const updatedJson = (await updateRes.json()) as { order: PublicOrderSummary };
    assert.equal(updatedJson.order.fulfilmentStatus, "confirmed");
    assert.equal(updatedJson.order.paymentStatus, "paid");
  });
});
