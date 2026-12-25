import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { createApp } from "../app.ts";
import type { AuthRepository } from "../repositories/auth.ts";
import {
  calculateDiscountMinor,
  type AdminCouponRecord,
  type CouponRepository,
} from "../repositories/coupon.ts";

const ADMIN_USER = {
  id: "admin-1",
  name: "Admin",
  email: "admin@example.com",
  role: "admin" as const,
};

const SESSION_TOKEN = "B".repeat(43);

const SAMPLE_COUPON: AdminCouponRecord = {
  id: "507f1f77bcf86cd799439099",
  code: "WELCOME10",
  discountType: "percentage",
  discountValue: 10,
  minOrderMinor: 100000,
  usedCount: 0,
  active: true,
};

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
  couponRepo: CouponRepository,
  fn: (baseUrl: string) => Promise<void>,
) {
  const app = createApp({
    isDatabaseReady: () => true,
    authRepository: createAuthRepo(),
    couponRepository: couponRepo,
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

test("calculateDiscountMinor computes percentage and capped fixed discounts", () => {
  assert.equal(calculateDiscountMinor("percentage", 10, 125000), 12500);
  assert.equal(calculateDiscountMinor("fixed", 20000, 125000), 20000);
  assert.equal(calculateDiscountMinor("fixed", 500000, 125000), 125000);
});

test("admin and public coupon routes validate and enforce auth", async () => {
  const repo: CouponRepository = {
    async listAll() {
      return [SAMPLE_COUPON];
    },
    async create(input) {
      return {
        ok: true,
        coupon: {
          id: "507f1f77bcf86cd799439100",
          code: input.code,
          discountType: input.discountType,
          discountValue: input.discountValue,
          minOrderMinor: input.minOrderMinor,
          ...(input.maxUses !== undefined ? { maxUses: input.maxUses } : {}),
          ...(input.expiresAt ? { expiresAt: input.expiresAt.toISOString() } : {}),
          active: input.active,
          usedCount: 0,
        },
      };
    },
    async setActive(id, active) {
      return { ...SAMPLE_COUPON, id, active };
    },
    async deleteById() {
      return true;
    },
    async validateForSubtotal(code, subtotalMinor) {
      if (code !== "WELCOME10") {
        return { ok: false, message: "Invalid promo code." };
      }
      return {
        ok: true,
        code,
        discountType: "percentage",
        discountValue: 10,
        discountMinor: calculateDiscountMinor("percentage", 10, subtotalMinor),
      };
    },
    async incrementUsage() {},
  };

  await withServer(repo, async (baseUrl) => {
    const unauth = await fetch(`${baseUrl}/api/admin/coupons`);
    assert.equal(unauth.status, 401);

    const listRes = await fetch(`${baseUrl}/api/admin/coupons`, {
      headers: { Cookie: `pillow_session=${SESSION_TOKEN}` },
    });
    assert.equal(listRes.status, 200);

    const badPct = await fetch(`${baseUrl}/api/admin/coupons`, {
      method: "POST",
      headers: {
        Cookie: `pillow_session=${SESSION_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        code: "OVER95",
        discountType: "percentage",
        discountValue: 95,
      }),
    });
    assert.equal(badPct.status, 400);

    const validateRes = await fetch(`${baseUrl}/api/coupons/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: "WELCOME10", subtotalMinor: 150000 }),
    });
    assert.equal(validateRes.status, 200);
    const json = (await validateRes.json()) as {
      coupon: { discountMinor: number };
    };
    assert.equal(json.coupon.discountMinor, 15000);
  });
});
