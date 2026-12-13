import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import mongoose from "mongoose";
import test, { type TestContext } from "node:test";
import type { Product } from "../../../client/app/types/product.ts";
import { createApp } from "../app.ts";
import { ProductModel } from "../models/product.ts";

const mongoUri = process.env.MONGODB_TEST_URI;
const integrationTest = mongoUri ? test : test.skip;

async function closeServer(server: Server) {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

integrationTest(
  "Product API reads active products from a local MongoDB and cleans up fixtures",
  async (context: TestContext) => {
    assert(mongoUri, "MONGODB_TEST_URI is required to run this integration test.");
    const parsedUri = new URL(mongoUri);
    assert.equal(parsedUri.protocol, "mongodb:");
    assert(
      ["127.0.0.1", "localhost", "::1"].includes(parsedUri.hostname),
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

    const prefix = `integration-${randomUUID()}`;
    const products: Array<
      Pick<Product, "slug" | "name" | "category" | "status">
    > = [
      {
        slug: `${prefix}-pillow-one`,
        name: "Integration Pillow One",
        category: { slug: "pillows" },
        status: "active",
      },
      {
        slug: `${prefix}-pillow-two`,
        name: "Integration Pillow Two",
        category: { slug: "pillows" },
        status: "active",
      },
      {
        slug: `${prefix}-pillow-three`,
        name: "Integration Pillow Three",
        category: { slug: "pillows" },
        status: "active",
      },
      {
        slug: `${prefix}-bedsheet`,
        name: "Integration Bedsheet",
        category: { slug: "bedsheets" },
        status: "active",
      },
      {
        slug: `${prefix}-draft`,
        name: "Integration Draft",
        category: { slug: "pillows" },
        status: "draft",
      },
      {
        slug: `${prefix}-archived`,
        name: "Integration Archived",
        category: { slug: "pillows" },
        status: "archived",
      },
    ];
    const slugs = products.map(({ slug }) => slug);
    let server: Server | undefined;

    try {
      assert.equal(
        await ProductModel.countDocuments({}),
        0,
        "Integration tests require an empty local pillow database.",
      );
      await ProductModel.init();
      await Promise.all(
        products.map((product) => new ProductModel(product).save()),
      );

      server = createServer(
        createApp({
          isDatabaseReady: () => mongoose.connection.readyState === 1,
        }),
      );
      server.listen(0, "127.0.0.1");
      await once(server, "listening");

      const address = server.address();
      assert(address && typeof address !== "string");
      const baseUrl = `http://127.0.0.1:${address.port}`;

      const listResponse = await fetch(
        `${baseUrl}/api/products?page=1&limit=2`,
      );
      assert.equal(listResponse.status, 200);
      const listBody = await listResponse.json();
      assert.deepEqual(listBody.pagination, {
        page: 1,
        limit: 2,
        total: 4,
        totalPages: 2,
      });
      assert.deepEqual(
        listBody.products.map((product: { slug: string }) => product.slug),
        [`${prefix}-bedsheet`, `${prefix}-pillow-one`],
      );

      const secondPageResponse = await fetch(
        `${baseUrl}/api/products?page=2&limit=2`,
      );
      assert.equal(secondPageResponse.status, 200);
      const secondPageBody = await secondPageResponse.json();
      assert.deepEqual(
        secondPageBody.products.map((product: { slug: string }) => product.slug),
        [`${prefix}-pillow-three`, `${prefix}-pillow-two`],
      );

      const categoryResponse = await fetch(
        `${baseUrl}/api/products?category=pillows&page=1&limit=2`,
      );
      assert.equal(categoryResponse.status, 200);
      const categoryBody = await categoryResponse.json();
      assert.deepEqual(categoryBody.pagination, {
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
      assert.deepEqual(
        categoryBody.products.map((product: { slug: string }) => product.slug),
        [`${prefix}-pillow-one`, `${prefix}-pillow-three`],
      );

      const activeProductResponse = await fetch(
        `${baseUrl}/api/products/${prefix}-pillow-one`,
      );
      assert.equal(activeProductResponse.status, 200);
      const activeProductBody = await activeProductResponse.json();
      assert.equal(activeProductBody.product.slug, `${prefix}-pillow-one`);
      assert.equal(activeProductBody.product.status, "active");

      for (const unavailableSlug of [
        `${prefix}-draft`,
        `${prefix}-archived`,
        `${prefix}-missing`,
      ]) {
        const response = await fetch(
          `${baseUrl}/api/products/${unavailableSlug}`,
        );
        assert.equal(response.status, 404, unavailableSlug);
      }

      assert(
        listBody.products.every(
          (product: { status: string }) => product.status === "active",
        ),
      );
      assert(
        secondPageBody.products.every(
          (product: { status: string }) => product.status === "active",
        ),
      );
    } finally {
      try {
        if (server?.listening) await closeServer(server);
      } finally {
        try {
          await ProductModel.deleteMany({ slug: { $in: slugs } });
        } finally {
          await mongoose.disconnect();
        }
      }
    }
  },
);
