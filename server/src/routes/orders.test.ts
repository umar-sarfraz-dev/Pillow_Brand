import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { createApp } from "../app.ts";
import type { AuthRepository } from "../repositories/auth.ts";
import type { OrderRepository, PublicOrderSummary } from "../repositories/order.ts";

const USER_A_EMAIL = "usera@example.com";
const USER_B_EMAIL = "userb@example.com";
const USER_A_TOKEN = "A".repeat(43);
const USER_B_TOKEN = "B".repeat(43);
const ADMIN_TOKEN = "C".repeat(43);
const ORDER_VIEW_TOKEN = "guest-secret-view-token-123456";

const ORDER_B: PublicOrderSummary = {
  orderNumber: "PLW-20261225-A1B2C3",
  createdAt: "2026-12-25T12:00:00.000Z",
  customer: {
    fullName: "User B",
    phone: "03001234567",
    email: USER_B_EMAIL,
    address: "House 12, Street 4, Gulberg",
    city: "Lahore",
  },
  items: [
    {
      productId: "prod-1",
      slug: "pillow-product-shot",
      name: "Pillow",
      unitPriceMinor: 125000,
      currency: "PKR",
      quantity: 2,
      lineTotalMinor: 250000,
    },
  ],
  subtotalMinor: 250000,
  shippingMinor: 0,
  totalMinor: 250000,
  currency: "PKR",
  paymentMethod: "cod",
  paymentStatus: "pending",
  fulfilmentStatus: "pending",
};

function createTestAuthRepo(): AuthRepository {
  return {
    async findUserBySessionToken(token) {
      if (token === USER_A_TOKEN) {
        return { id: "user-a", name: "User A", email: USER_A_EMAIL, role: "customer" };
      }
      if (token === USER_B_TOKEN) {
        return { id: "user-b", name: "User B", email: USER_B_EMAIL, role: "customer" };
      }
      if (token === ADMIN_TOKEN) {
        return { id: "admin-1", name: "Admin", email: "admin@example.com", role: "admin" };
      }
      return null;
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
  repository: OrderRepository,
  fn: (baseUrl: string) => Promise<void>,
  authRepo: AuthRepository = createTestAuthRepo(),
) {
  const app = createApp({
    isDatabaseReady: () => true,
    orderRepository: repository,
    authRepository: authRepo,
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

test("POST /api/orders validates customer fields and cart items", async () => {
  const repo: OrderRepository = {
    async createOrder() {
      throw new Error("Should not reach repository");
    },
    async findAuthorizedOrder() {
      return null;
    },
    async findByCustomerUserId() {
      return [];
    },
  };

  await withServer(repo, async (baseUrl) => {
    const emptyItemsRes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer: {
          fullName: "Umar Sarfraz",
          phone: "03001234567",
          address: "House 12, Gulberg",
          city: "Lahore",
        },
        items: [],
      }),
    });
    assert.equal(emptyItemsRes.status, 400);

    const badEmailRes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer: {
          fullName: "Umar Sarfraz",
          phone: "03001234567",
          email: "not-an-email",
          address: "House 12, Gulberg",
          city: "Lahore",
        },
        items: [{ slug: "pillow-product-shot", quantity: 1 }],
      }),
    });
    assert.equal(badEmailRes.status, 400);
  });
});

test("POST /api/orders returns viewToken and GET /api/orders/:orderNumber enforces userId ownership & token", async () => {
  const repo: OrderRepository = {
    async createOrder(input) {
      assert.equal(input.customer.city, "Lahore");
      assert.equal(input.customerUserId, "user-b");
      return { ok: true, order: ORDER_B, viewToken: ORDER_VIEW_TOKEN };
    },
    async findAuthorizedOrder(orderNumber, access) {
      if (orderNumber !== ORDER_B.orderNumber) return null;
      if (access.userId === "user-b") return ORDER_B;
      if (access.viewToken === ORDER_VIEW_TOKEN) return ORDER_B;
      return null;
    },
    async findByCustomerUserId(userId) {
      return userId === "user-b" ? [ORDER_B] : [];
    },
  };

  await withServer(repo, async (baseUrl) => {
    const createRes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `pillow_session=${USER_B_TOKEN}`,
      },
      body: JSON.stringify({
        customer: {
          fullName: "User B",
          phone: "03001234567",
          email: USER_B_EMAIL,
          address: "House 12, Street 4, Gulberg",
          city: "Lahore",
        },
        items: [{ slug: "pillow-product-shot", quantity: 2 }],
      }),
    });
    assert.equal(createRes.status, 201);
    const createdJson = (await createRes.json()) as {
      order: PublicOrderSummary;
      viewToken: string;
    };
    assert.equal(createdJson.viewToken, ORDER_VIEW_TOKEN);

    // 1. Missing token & not logged in -> 404
    const noAuthNoToken = await fetch(`${baseUrl}/api/orders/${ORDER_B.orderNumber}`);
    assert.equal(noAuthNoToken.status, 404);

    // 2. Wrong guest token -> 404
    const wrongToken = await fetch(
      `${baseUrl}/api/orders/${ORDER_B.orderNumber}?token=wrong-token`,
    );
    assert.equal(wrongToken.status, 404);

    // 3. User A trying to read User B's order -> 404 (IDOR blocked)
    const userAOnOrderB = await fetch(`${baseUrl}/api/orders/${ORDER_B.orderNumber}`, {
      headers: { Cookie: `pillow_session=${USER_A_TOKEN}` },
    });
    assert.equal(userAOnOrderB.status, 404);

    // 4. User B reading own order -> 200
    const userBOnOrderB = await fetch(`${baseUrl}/api/orders/${ORDER_B.orderNumber}`, {
      headers: { Cookie: `pillow_session=${USER_B_TOKEN}` },
    });
    assert.equal(userBOnOrderB.status, 200);
    const userBJson = (await userBOnOrderB.json()) as { order: PublicOrderSummary };
    assert.equal(userBJson.order.totalMinor, 250000);

    // 5. Guest with valid viewToken -> 200
    const guestWithToken = await fetch(
      `${baseUrl}/api/orders/${ORDER_B.orderNumber}?token=${encodeURIComponent(ORDER_VIEW_TOKEN)}`,
    );
    assert.equal(guestWithToken.status, 200);

    // 6. Admin on public order route without token -> 404 (admin uses /api/admin/orders)
    const adminOnPublicRoute = await fetch(`${baseUrl}/api/orders/${ORDER_B.orderNumber}`, {
      headers: { Cookie: `pillow_session=${ADMIN_TOKEN}` },
    });
    assert.equal(adminOnPublicRoute.status, 404);

    // 7. Invalid order number format -> 400
    const badFormatRes = await fetch(`${baseUrl}/api/orders/invalid-order`);
    assert.equal(badFormatRes.status, 400);
  });
});

test("POST /api/orders blocks authenticated admin sessions with 403", async () => {
  const repo: OrderRepository = {
    async createOrder() {
      throw new Error("Should not create order for admin");
    },
    async findAuthorizedOrder() {
      return null;
    },
    async findByCustomerUserId() {
      return [];
    },
  };

  await withServer(repo, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `pillow_session=${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({
        customer: {
          fullName: "Admin User",
          phone: "03001234567",
          address: "House 12, Gulberg",
          city: "Lahore",
        },
        items: [{ slug: "pillow-product-shot", quantity: 1 }],
      }),
    });
    assert.equal(res.status, 403);
  });
});
