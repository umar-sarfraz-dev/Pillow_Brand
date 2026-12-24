import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import type { Product } from "../../../client/app/types/product.ts";
import { createApp } from "../app.ts";
import type { PublicUser } from "../auth/types.ts";
import type { AuthRepository } from "../repositories/auth.ts";
import type {
  ProductAdminRepository,
  ProductCreateInput,
  ProductUpdateInput,
} from "../repositories/product-admin.ts";

const ADMIN_TOKEN = "A".repeat(43);
const CUSTOMER_TOKEN = "B".repeat(43);
const STAFF_TOKEN = "C".repeat(43);
const VALID_PRODUCT_ID = "507f1f77bcf86cd799439011";
const MISSING_PRODUCT_ID = "507f1f77bcf86cd799439099";

const adminUser: PublicUser = {
  id: "admin-id",
  name: "Admin User",
  email: "admin@example.com",
  role: "admin",
};

const customerUser: PublicUser = {
  id: "customer-id",
  name: "Customer User",
  email: "customer@example.com",
  role: "customer",
};

const staffUser: PublicUser = {
  id: "staff-id",
  name: "Staff User",
  email: "staff@example.com",
  role: "staff",
};

const sampleProductInput: ProductCreateInput = {
  slug: "organic-cotton-pillow",
  name: "Organic Cotton Pillow",
  category: { slug: "pillows" },
  description: "Breathable cotton weave.",
  price: { amountMinor: 450000, currency: "PKR" },
  salePrice: { amountMinor: 399000, currency: "PKR" },
  status: "draft",
};

const sampleProduct: Product = {
  id: VALID_PRODUCT_ID,
  ...sampleProductInput,
};

function mergeProductUpdate(input: ProductUpdateInput): Product {
  const { price, salePrice, stockQuantity, ...fields } = input;
  const updated: Product = { ...sampleProduct, ...fields };
  if (price !== undefined) updated.price = price ?? undefined;
  if (salePrice !== undefined) updated.salePrice = salePrice ?? undefined;
  if (stockQuantity !== undefined) {
    updated.stockQuantity = stockQuantity ?? undefined;
  }
  return updated;
}

function createMockAdminProductRepo(
  overrides: Partial<ProductAdminRepository> = {},
): ProductAdminRepository {
  return {
    listAll: async () => ({ products: [sampleProduct], total: 1 }),
    findById: async (id) => (id === VALID_PRODUCT_ID ? sampleProduct : null),
    create: async (input) => ({ id: VALID_PRODUCT_ID, ...input }),
    updateById: async (id, input) =>
      id === VALID_PRODUCT_ID ? mergeProductUpdate(input) : null,
    archiveById: async (id) =>
      id === VALID_PRODUCT_ID ? { ...sampleProduct, status: "archived" } : null,
    ...overrides,
  };
}

async function withServer(
  productRepo: ProductAdminRepository,
  roleForCookie: "admin" | "customer" | "staff" | "none",
  run: (baseUrl: string) => Promise<void>,
) {
  const authRepo: AuthRepository = {
    createCustomer: async () => customerUser,
    findUserByEmail: async () => null,
    createSession: async () => ADMIN_TOKEN,
    findUserBySessionToken: async () => {
      if (roleForCookie === "admin") return adminUser;
      if (roleForCookie === "customer") return customerUser;
      if (roleForCookie === "staff") return staffUser;
      return null;
    },
    revokeSessionByToken: async () => {},
  };

  const server = createServer(
    createApp({
      isDatabaseReady: () => true,
      authRepository: authRepo,
      adminProductRepository: productRepo,
    }),
  );
  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  const address = server.address();
  assert(address && typeof address !== "string");

  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("admin product routes require authentication and reject customer and staff roles", async () => {
  await withServer(createMockAdminProductRepo(), "none", async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/admin/products`);
    assert.equal(response.status, 401);
  });

  await withServer(createMockAdminProductRepo(), "customer", async (baseUrl) => {
    const createResponse = await fetch(`${baseUrl}/api/admin/products`, {
      method: "POST",
      headers: {
        Cookie: `pillow_session=${CUSTOMER_TOKEN}`,
        "Content-Type": "application/json",
        "X-Role": "admin",
      },
      body: JSON.stringify(sampleProductInput),
    });
    assert.equal(createResponse.status, 403);
  });

  await withServer(createMockAdminProductRepo(), "staff", async (baseUrl) => {
    const updateResponse = await fetch(
      `${baseUrl}/api/admin/products/${VALID_PRODUCT_ID}`,
      {
        method: "PATCH",
        headers: {
          Cookie: `pillow_session=${STAFF_TOKEN}`,
          "Content-Type": "application/json",
          "X-User-Role": "admin",
        },
        body: JSON.stringify({ status: "active" }),
      },
    );
    assert.equal(updateResponse.status, 403);

    const archiveResponse = await fetch(
      `${baseUrl}/api/admin/products/${VALID_PRODUCT_ID}`,
      {
        method: "DELETE",
        headers: { Cookie: `pillow_session=${STAFF_TOKEN}` },
      },
    );
    assert.equal(archiveResponse.status, 403);
  });
});

test("admin can list and get products with filter and pagination validation", async () => {
  let receivedStatus: string | undefined;
  let receivedCategory: string | undefined;

  const repo = createMockAdminProductRepo({
    listAll: async (options) => {
      receivedStatus = options.status;
      receivedCategory = options.category;
      return { products: [sampleProduct], total: 1 };
    },
  });

  await withServer(repo, "admin", async (baseUrl) => {
    const listResponse = await fetch(
      `${baseUrl}/api/admin/products?status=draft&category=pillows&page=1&limit=10`,
      { headers: { Cookie: `pillow_session=${ADMIN_TOKEN}` } },
    );
    assert.equal(listResponse.status, 200);
    assert.equal(listResponse.headers.get("cache-control"), "no-store");
    assert.equal(receivedStatus, "draft");
    assert.equal(receivedCategory, "pillows");
    const listBody = (await listResponse.json()) as {
      products: Product[];
      pagination: { total: number; totalPages: number };
    };
    assert.equal(listBody.products.length, 1);
    assert.equal(listBody.pagination.total, 1);

    const badStatus = await fetch(
      `${baseUrl}/api/admin/products?status=deleted`,
      { headers: { Cookie: `pillow_session=${ADMIN_TOKEN}` } },
    );
    assert.equal(badStatus.status, 400);

    const badId = await fetch(`${baseUrl}/api/admin/products/not-an-id`, {
      headers: { Cookie: `pillow_session=${ADMIN_TOKEN}` },
    });
    assert.equal(badId.status, 400);

    const missing = await fetch(
      `${baseUrl}/api/admin/products/${MISSING_PRODUCT_ID}`,
      { headers: { Cookie: `pillow_session=${ADMIN_TOKEN}` } },
    );
    assert.equal(missing.status, 404);

    const found = await fetch(
      `${baseUrl}/api/admin/products/${VALID_PRODUCT_ID}`,
      { headers: { Cookie: `pillow_session=${ADMIN_TOKEN}` } },
    );
    assert.equal(found.status, 200);
    assert.deepEqual(await found.json(), { product: sampleProduct });
  });
});

test("admin product creation validates payloads and handles duplicate slugs", async () => {
  let createdInput: ProductCreateInput | undefined;
  const repo = createMockAdminProductRepo({
    create: async (input) => {
      createdInput = input;
      return { id: VALID_PRODUCT_ID, ...input };
    },
  });

  await withServer(repo, "admin", async (baseUrl) => {
    const created = await fetch(`${baseUrl}/api/admin/products`, {
      method: "POST",
      headers: {
        Cookie: `pillow_session=${ADMIN_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(sampleProductInput),
    });
    assert.equal(created.status, 201);
    assert.equal(createdInput?.slug, "organic-cotton-pillow");

    const incompleteProduct = await fetch(`${baseUrl}/api/admin/products`, {
      method: "POST",
      headers: {
        Cookie: `pillow_session=${ADMIN_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        slug: "coming-soon-pillow",
        name: "Pillow",
        category: { slug: "pillows" },
        images: [{ url: "/images/pillow.webp", altText: "Pillow." }],
        status: "active",
        detailsStatus: "coming-soon",
        stockQuantity: 0,
      }),
    });
    assert.equal(incompleteProduct.status, 201);
    assert.equal(createdInput?.detailsStatus, "coming-soon");
    assert.equal(createdInput?.stockQuantity, 0);

    const invalidStock = await fetch(`${baseUrl}/api/admin/products`, {
      method: "POST",
      headers: {
        Cookie: `pillow_session=${ADMIN_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...sampleProductInput,
        stockQuantity: -1,
      }),
    });
    assert.equal(invalidStock.status, 400);

    const invalidDetailsStatus = await fetch(
      `${baseUrl}/api/admin/products`,
      {
        method: "POST",
        headers: {
          Cookie: `pillow_session=${ADMIN_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...sampleProductInput,
          detailsStatus: "unavailable",
        }),
      },
    );
    assert.equal(invalidDetailsStatus.status, 400);

    const incompleteCompleteProduct = await fetch(
      `${baseUrl}/api/admin/products`,
      {
        method: "POST",
        headers: {
          Cookie: `pillow_session=${ADMIN_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...sampleProductInput,
          price: undefined,
          salePrice: undefined,
          detailsStatus: "complete",
        }),
      },
    );
    assert.equal(incompleteCompleteProduct.status, 400);

    const unknownField = await fetch(`${baseUrl}/api/admin/products`, {
      method: "POST",
      headers: {
        Cookie: `pillow_session=${ADMIN_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...sampleProductInput, stock: 99 }),
    });
    assert.equal(unknownField.status, 400);

    for (const protectedField of [
      { id: "custom-id" },
      { _id: VALID_PRODUCT_ID },
      { createdAt: "2026-01-01T00:00:00.000Z" },
      { updatedAt: "2026-01-01T00:00:00.000Z" },
      { __v: 1 },
    ]) {
      const protectedResponse = await fetch(`${baseUrl}/api/admin/products`, {
        method: "POST",
        headers: {
          Cookie: `pillow_session=${ADMIN_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...sampleProductInput, ...protectedField }),
      });
      assert.equal(protectedResponse.status, 400);
    }

    const badSalePrice = await fetch(`${baseUrl}/api/admin/products`, {
      method: "POST",
      headers: {
        Cookie: `pillow_session=${ADMIN_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...sampleProductInput,
        salePrice: { amountMinor: 500000, currency: "PKR" },
      }),
    });
    assert.equal(badSalePrice.status, 400);
  });

  const duplicateRepo = createMockAdminProductRepo({
    create: async () => {
      const error = new Error("E11000 duplicate key") as Error & { code: number };
      error.code = 11000;
      throw error;
    },
  });

  await withServer(duplicateRepo, "admin", async (baseUrl) => {
    const conflict = await fetch(`${baseUrl}/api/admin/products`, {
      method: "POST",
      headers: {
        Cookie: `pillow_session=${ADMIN_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(sampleProductInput),
    });
    assert.equal(conflict.status, 409);
    assert.deepEqual(await conflict.json(), {
      error: {
        code: "DUPLICATE_SLUG",
        message: "A product with this slug already exists.",
      },
    });
  });
});

test("admin product update and archival handle validation, protected fields, 404, 409, and 500 safely", async () => {
  let updatedPatch: ProductUpdateInput | undefined;
  const repo = createMockAdminProductRepo({
    updateById: async (id, input) => {
      updatedPatch = input;
      return id === VALID_PRODUCT_ID ? mergeProductUpdate(input) : null;
    },
  });

  await withServer(repo, "admin", async (baseUrl) => {
    const emptyPatch = await fetch(
      `${baseUrl}/api/admin/products/${VALID_PRODUCT_ID}`,
      {
        method: "PATCH",
        headers: {
          Cookie: `pillow_session=${ADMIN_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      },
    );
    assert.equal(emptyPatch.status, 400);

    const clearPrices = await fetch(
      `${baseUrl}/api/admin/products/${VALID_PRODUCT_ID}`,
      {
        method: "PATCH",
        headers: {
          Cookie: `pillow_session=${ADMIN_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ price: null, salePrice: null }),
      },
    );
    assert.equal(clearPrices.status, 200);
    assert.deepEqual(updatedPatch, { price: null, salePrice: null });

    const invalidStockPatch = await fetch(
      `${baseUrl}/api/admin/products/${VALID_PRODUCT_ID}`,
      {
        method: "PATCH",
        headers: {
          Cookie: `pillow_session=${ADMIN_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ stockQuantity: 1.5 }),
      },
    );
    assert.equal(invalidStockPatch.status, 400);

    const clearStockPatch = await fetch(
      `${baseUrl}/api/admin/products/${VALID_PRODUCT_ID}`,
      {
        method: "PATCH",
        headers: {
          Cookie: `pillow_session=${ADMIN_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ stockQuantity: null }),
      },
    );
    assert.equal(clearStockPatch.status, 200);
    assert.deepEqual(updatedPatch, { stockQuantity: null });

    const protectedPatch = await fetch(
      `${baseUrl}/api/admin/products/${VALID_PRODUCT_ID}`,
      {
        method: "PATCH",
        headers: {
          Cookie: `pillow_session=${ADMIN_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: "tampered", createdAt: "2026-01-01" }),
      },
    );
    assert.equal(protectedPatch.status, 400);

    const updated = await fetch(
      `${baseUrl}/api/admin/products/${VALID_PRODUCT_ID}`,
      {
        method: "PATCH",
        headers: {
          Cookie: `pillow_session=${ADMIN_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "active", name: "Updated Pillow" }),
      },
    );
    assert.equal(updated.status, 200);
    assert.deepEqual(updatedPatch, { status: "active", name: "Updated Pillow" });

    const missingPatch = await fetch(
      `${baseUrl}/api/admin/products/${MISSING_PRODUCT_ID}`,
      {
        method: "PATCH",
        headers: {
          Cookie: `pillow_session=${ADMIN_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "active" }),
      },
    );
    assert.equal(missingPatch.status, 404);

    const archived = await fetch(
      `${baseUrl}/api/admin/products/${VALID_PRODUCT_ID}`,
      {
        method: "DELETE",
        headers: { Cookie: `pillow_session=${ADMIN_TOKEN}` },
      },
    );
    assert.equal(archived.status, 200);
    const archivedBody = (await archived.json()) as { product: Product };
    assert.equal(archivedBody.product.id, VALID_PRODUCT_ID);
    assert.equal(archivedBody.product.status, "archived");

    const missingArchive = await fetch(
      `${baseUrl}/api/admin/products/${MISSING_PRODUCT_ID}`,
      {
        method: "DELETE",
        headers: { Cookie: `pillow_session=${ADMIN_TOKEN}` },
      },
    );
    assert.equal(missingArchive.status, 404);
  });

  const failingRepo = createMockAdminProductRepo({
    archiveById: async () => {
      throw new Error("Sensitive MongoDB connection string");
    },
  });

  await withServer(failingRepo, "admin", async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/admin/products/${VALID_PRODUCT_ID}`,
      {
        method: "DELETE",
        headers: { Cookie: `pillow_session=${ADMIN_TOKEN}` },
      },
    );
    assert.equal(response.status, 500);
    const body = await response.text();
    assert.equal(body.includes("Sensitive"), false);
  });
});
