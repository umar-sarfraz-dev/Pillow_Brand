import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import mongoose from "mongoose";
import test, { type TestContext } from "node:test";
import type { Product } from "../../../client/app/types/product.ts";
import { createApp } from "../app.ts";
import { AuthSessionModel } from "../models/auth-session.ts";
import { ProductModel } from "../models/product.ts";
import { UserModel } from "../models/user.ts";
import { authRepository } from "../repositories/auth.ts";
import { hashPassword } from "../security/password.ts";

const mongoUri = process.env.MONGODB_TEST_URI;
const integrationTest = mongoUri ? test : test.skip;

async function closeServer(server: Server) {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

integrationTest(
  "admin product CRUD persists, validates, updates, and archives safely in local MongoDB",
  async (context: TestContext) => {
    assert(mongoUri, "MONGODB_TEST_URI is required to run this integration test.");
    const parsedUri = new URL(mongoUri);
    assert(
      parsedUri.hostname === "127.0.0.1" || parsedUri.hostname === "localhost",
      "Integration tests may only connect to a local MongoDB instance.",
    );
    assert.equal(
      parsedUri.pathname,
      "/pillow",
      "Integration tests may only use the configured local pillow database.",
    );

    try {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 3000 });
    } catch (error) {
      await mongoose.disconnect();
      const errorName = error instanceof Error ? error.name : "unknown error";
      context.skip(`Local MongoDB is unavailable (${errorName}).`);
      return;
    }

    const suffix = randomUUID();
    const adminEmail = `admin-crud-${suffix}@example.test`;
    const slug = `integration-crud-${suffix}`;
    const secondSlug = `integration-crud-second-${suffix}`;
    const fixtureSlugs = [slug, secondSlug];
    let server: Server | undefined;

    try {
      const admin = await UserModel.create({
        name: "Integration Admin",
        email: adminEmail,
        passwordHash: await hashPassword("integration-only password"),
        role: "admin",
      });
      const adminToken = await authRepository.createSession(admin.id);

      const app = createApp({
        isDatabaseReady: () => mongoose.connection.readyState === 1,
      });
      server = createServer(app);
      server.listen(0, "127.0.0.1");
      await once(server, "listening");

      const address = server.address();
      assert(address && typeof address !== "string");
      const baseUrl = `http://127.0.0.1:${address.port}`;

      // 1. Create draft product
      const createResponse = await fetch(`${baseUrl}/api/admin/products`, {
        method: "POST",
        headers: {
          Cookie: `pillow_session=${adminToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          slug,
          name: "Integration Cotton Pillow",
          category: { slug: "pillows" },
          price: { amountMinor: 420000, currency: "PKR" },
          status: "draft",
        }),
      });
      assert.equal(createResponse.status, 201);
      const createdBody = (await createResponse.json()) as { product: Product };
      assert.equal(createdBody.product.slug, slug);
      assert.equal(createdBody.product.status, "draft");

      // 2. Duplicate slug returns 409
      const duplicateResponse = await fetch(`${baseUrl}/api/admin/products`, {
        method: "POST",
        headers: {
          Cookie: `pillow_session=${adminToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          slug,
          name: "Duplicate Slug Pillow",
          category: { slug: "pillows" },
          status: "draft",
        }),
      });
      assert.equal(duplicateResponse.status, 409);

      // 3. Invalid salePrice against stored regular price on PATCH returns 400
      const badSaleResponse = await fetch(
        `${baseUrl}/api/admin/products/${createdBody.product.id}`,
        {
          method: "PATCH",
          headers: {
            Cookie: `pillow_session=${adminToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            salePrice: { amountMinor: 500000, currency: "PKR" },
          }),
        },
      );
      assert.equal(badSaleResponse.status, 400);

      // 4. Valid PATCH activates product and sets valid salePrice
      const updateResponse = await fetch(
        `${baseUrl}/api/admin/products/${createdBody.product.id}`,
        {
          method: "PATCH",
          headers: {
            Cookie: `pillow_session=${adminToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status: "active",
            salePrice: { amountMinor: 380000, currency: "PKR" },
          }),
        },
      );
      assert.equal(updateResponse.status, 200);
      const updatedBody = (await updateResponse.json()) as { product: Product };
      assert.equal(updatedBody.product.status, "active");
      assert.equal(updatedBody.product.salePrice?.amountMinor, 380000);

      // 5. Public GET /api/products/:slug now sees active product
      const publicResponse = await fetch(`${baseUrl}/api/products/${slug}`);
      assert.equal(publicResponse.status, 200);

      // 6. Archive product via DELETE and verify it is preserved for admin but hidden from public catalogue
      const archiveResponse = await fetch(
        `${baseUrl}/api/admin/products/${createdBody.product.id}`,
        {
          method: "DELETE",
          headers: { Cookie: `pillow_session=${adminToken}` },
        },
      );
      assert.equal(archiveResponse.status, 200);
      const archivedBody = (await archiveResponse.json()) as { product: Product };
      assert.equal(archivedBody.product.status, "archived");

      const adminAfterArchive = await fetch(
        `${baseUrl}/api/admin/products/${createdBody.product.id}`,
        {
          headers: { Cookie: `pillow_session=${adminToken}` },
        },
      );
      assert.equal(adminAfterArchive.status, 200);
      const adminArchivedBody = (await adminAfterArchive.json()) as {
        product: Product;
      };
      assert.equal(adminArchivedBody.product.status, "archived");

      const publicAfterArchive = await fetch(`${baseUrl}/api/products/${slug}`);
      assert.equal(publicAfterArchive.status, 404);

      const publicListAfterArchive = await fetch(`${baseUrl}/api/products`);
      assert.equal(publicListAfterArchive.status, 200);
      const publicListBody = (await publicListAfterArchive.json()) as {
        products: Product[];
      };
      assert.equal(
        publicListBody.products.some((product) => product.slug === slug),
        false,
      );
    } finally {
      try {
        await ProductModel.deleteMany({ slug: { $in: fixtureSlugs } });
        const user = await UserModel.findOne({ email: adminEmail }).select("_id").exec();
        if (user) {
          await AuthSessionModel.deleteMany({ userId: user._id });
        }
        await UserModel.deleteOne({ email: adminEmail });
      } finally {
        if (server) await closeServer(server);
        await mongoose.disconnect();
      }
    }
  },
);
