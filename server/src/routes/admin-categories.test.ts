import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { createApp } from "../app.ts";
import type { AuthRepository } from "../repositories/auth.ts";
import type {
  AdminCategoryRecord,
  CategoryAdminRepository,
} from "../repositories/category-admin.ts";

const ADMIN_USER = {
  id: "admin-1",
  name: "Admin",
  email: "admin@example.com",
  role: "admin" as const,
};

const SAMPLE_CATEGORY: AdminCategoryRecord = {
  id: "507f1f77bcf86cd799439011",
  name: "Pillows",
  slug: "pillows",
  image: "/images/optimized/pillows-lifestyle.webp",
  imageAlt: "Neutral pillows",
  visible: true,
  sortOrder: 2,
  productCount: 3,
  updatedAt: "2026-12-25T12:00:00.000Z",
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
  categoryAdminRepository: CategoryAdminRepository,
  fn: (baseUrl: string) => Promise<void>,
) {
  const app = createApp({
    isDatabaseReady: () => true,
    authRepository: createAuthRepo(),
    adminCategoryRepository: categoryAdminRepository,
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

test("admin categories supports listing, creating, validation, and safe delete guard", async () => {
  const repo: CategoryAdminRepository = {
    async listAll() {
      return [SAMPLE_CATEGORY];
    },
    async create(input) {
      return {
        ok: true,
        category: {
          id: "507f1f77bcf86cd799439012",
          ...input,
          productCount: 0,
          updatedAt: "2026-12-25T12:05:00.000Z",
        },
      };
    },
    async updateById(id, input) {
      return {
        ok: true,
        category: {
          id,
          ...input,
          productCount: 3,
          updatedAt: "2026-12-25T12:05:00.000Z",
        },
      };
    },
    async deleteById(id) {
      if (id === SAMPLE_CATEGORY.id) {
        return {
          ok: false,
          status: 409,
          code: "CATEGORY_IN_USE",
          message: "Cannot delete category while products belong to it.",
        };
      }
      return { ok: true };
    },
  };

  await withServer(repo, async (baseUrl) => {
    const unauth = await fetch(`${baseUrl}/api/admin/categories`);
    assert.equal(unauth.status, 401);

    const listRes = await fetch(`${baseUrl}/api/admin/categories`, {
      headers: { Cookie: `pillow_session=${SESSION_TOKEN}` },
    });
    assert.equal(listRes.status, 200);
    const listJson = (await listRes.json()) as { categories: AdminCategoryRecord[] };
    assert.equal(listJson.categories[0]?.slug, "pillows");

    const badImgRes = await fetch(`${baseUrl}/api/admin/categories`, {
      method: "POST",
      headers: {
        Cookie: `pillow_session=${SESSION_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "Throws",
        slug: "throws",
        image: "https://example.com/bad.jpg",
      }),
    });
    assert.equal(badImgRes.status, 400);

    const createRes = await fetch(`${baseUrl}/api/admin/categories`, {
      method: "POST",
      headers: {
        Cookie: `pillow_session=${SESSION_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "Bolsters",
        slug: "bolsters",
        sortOrder: 4,
      }),
    });
    assert.equal(createRes.status, 201);

    const deleteInUseRes = await fetch(
      `${baseUrl}/api/admin/categories/${SAMPLE_CATEGORY.id}`,
      {
        method: "DELETE",
        headers: { Cookie: `pillow_session=${SESSION_TOKEN}` },
      },
    );
    assert.equal(deleteInUseRes.status, 409);
  });
});
