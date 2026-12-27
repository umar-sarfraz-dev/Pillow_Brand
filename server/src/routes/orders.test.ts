import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { createApp } from "../app.ts";
import type { OrderRepository, PublicOrderSummary } from "../repositories/order.ts";
import type { AuthRepository } from "../repositories/auth.ts";

const SAMPLE_ORDER: PublicOrderSummary = {
  orderNumber: "PLW-20261225-A1B2C3",
  createdAt: "2026-12-25T12:00:00.000Z",
  customer: {
    fullName: "Umar Sarfraz",
    phone: "03001234567",
    email: "umar@example.com",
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

async function withServer(
  repository: OrderRepository,
  fn: (baseUrl: string) => Promise<void>,
  authRepo?: AuthRepository,
) {
  const app = createApp({
    isDatabaseReady: () => true,
    orderRepository: repository,
    ...(authRepo ? { authRepository: authRepo } : {}),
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
    async findByOrderNumber() {
      return null;
    },
    async findByCustomerEmail() {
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

test("POST /api/orders creates a COD order and GET /api/orders/:orderNumber returns it", async () => {
  const repo: OrderRepository = {
    async createOrder(input) {
      assert.equal(input.customer.city, "Lahore");
      assert.deepEqual(input.items, [{ slug: "pillow-product-shot", quantity: 2 }]);
      return { ok: true, order: SAMPLE_ORDER };
    },
    async findByOrderNumber(orderNumber) {
      return orderNumber === SAMPLE_ORDER.orderNumber ? SAMPLE_ORDER : null;
    },
    async findByCustomerEmail() {
      return [SAMPLE_ORDER];
    },
  };

  await withServer(repo, async (baseUrl) => {
    const createRes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer: {
          fullName: "Umar Sarfraz",
          phone: "03001234567",
          email: "umar@example.com",
          address: "House 12, Street 4, Gulberg",
          city: "Lahore",
        },
        items: [{ slug: "pillow-product-shot", quantity: 2 }],
      }),
    });
    assert.equal(createRes.status, 201);
    const createdJson = (await createRes.json()) as { order: PublicOrderSummary };
    assert.equal(createdJson.order.orderNumber, SAMPLE_ORDER.orderNumber);
    assert.equal(createdJson.order.paymentMethod, "cod");

    const getRes = await fetch(`${baseUrl}/api/orders/${SAMPLE_ORDER.orderNumber}`);
    assert.equal(getRes.status, 200);
    const getJson = (await getRes.json()) as { order: PublicOrderSummary };
    assert.equal(getJson.order.totalMinor, 250000);

    const badFormatRes = await fetch(`${baseUrl}/api/orders/invalid-order`);
    assert.equal(badFormatRes.status, 400);

    const missingRes = await fetch(`${baseUrl}/api/orders/PLW-20261225-FFFFFF`);
    assert.equal(missingRes.status, 404);
  });
});

test("POST /api/orders blocks authenticated admin sessions with 403", async () => {
  const adminToken = "C".repeat(43);
  const repo: OrderRepository = {
    async createOrder() {
      throw new Error("Should not create order for admin");
    },
    async findByOrderNumber() {
      return null;
    },
    async findByCustomerEmail() {
      return [];
    },
  };
  const authRepo: AuthRepository = {
    async findUserBySessionToken(token) {
      if (token === adminToken) {
        return {
          id: "admin-1",
          name: "Admin",
          email: "admin@example.com",
          role: "admin",
        };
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

  await withServer(
    repo,
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `pillow_session=${adminToken}`,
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
    },
    authRepo,
  );
});
