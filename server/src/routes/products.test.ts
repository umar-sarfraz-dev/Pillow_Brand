import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import type { Product } from "../../../client/app/types/product.ts";
import { createApp } from "../app.ts";
import type {
  ActiveProductListOptions,
  ProductReadRepository,
} from "../repositories/product-read.ts";
import { emptyProductFilterFacets } from "../../../client/app/types/product-filters.ts";

const activeProduct: Product = {
  id: "product-id",
  slug: "sample-pillow",
  name: "Sample Pillow",
  category: { slug: "pillows" },
  status: "active",
};

async function withServer(
  repository: ProductReadRepository,
  run: (baseUrl: string) => Promise<void>,
) {
  const server = createServer(
    createApp({
      isDatabaseReady: () => true,
      productRepository: repository,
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
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  }
}

function createRepository(
  overrides: Partial<ProductReadRepository> = {},
): ProductReadRepository {
  return {
    listActive: async () => ({ products: [activeProduct], total: 1 }),
    getFacets: async () => emptyProductFilterFacets,
    findActiveBySlug: async () => activeProduct,
    ...overrides,
  };
}

test("product list returns active results and pagination metadata", async () => {
  let receivedOptions: ActiveProductListOptions | undefined;
  const repository = createRepository({
    listActive: async (options) => {
      receivedOptions = options;
      return { products: [activeProduct], total: 12 };
    },
  });

  await withServer(repository, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/products?page=2&limit=5&category=pillows`,
    );

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      products: [activeProduct],
      pagination: { page: 2, limit: 5, total: 12, totalPages: 3 },
    });
    assert.deepEqual(receivedOptions, {
      skip: 5,
      limit: 5,
      categories: ["pillows"],
    });
  });
});

test("product list applies default pagination and an empty category filter", async () => {
  let receivedOptions: ActiveProductListOptions | undefined;
  const repository = createRepository({
    listActive: async (options) => {
      receivedOptions = options;
      return { products: [], total: 0 };
    },
  });

  await withServer(repository, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/products`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      products: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
    assert.deepEqual(receivedOptions, { skip: 0, limit: 20 });
  });
});

test("product list passes multi-select and price filters to the repository", async () => {
  let receivedOptions: ActiveProductListOptions | undefined;
  const repository = createRepository({
    listActive: async (options) => {
      receivedOptions = options;
      return { products: [], total: 0 };
    },
  });

  await withServer(repository, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/products?category=pillows&category=bedsheets&color=Almond&size=Queen&minPrice=1000&currency=PKR`,
    );

    assert.equal(response.status, 200);
    assert.deepEqual(receivedOptions, {
      skip: 0,
      limit: 20,
      categories: ["pillows", "bedsheets"],
      colors: ["Almond"],
      sizes: ["Queen"],
      minPriceMinor: 1000,
      currency: "PKR",
    });
  });
});

test("facets return complete-data counts using current filters", async () => {
  let receivedOptions:
    | Parameters<ProductReadRepository["getFacets"]>[0]
    | undefined;
  const repository = createRepository({
    getFacets: async (options) => {
      receivedOptions = options;
      return {
        ...emptyProductFilterFacets,
        categories: [{ value: "pillows", count: 7 }],
      };
    },
  });

  await withServer(repository, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/products/facets?category=pillows&q=linen`,
    );

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      facets: {
        ...emptyProductFilterFacets,
        categories: [{ value: "pillows", count: 7 }],
      },
    });
    assert.deepEqual(receivedOptions, {
      categories: ["pillows"],
      q: "linen",
    });
  });
});

test("invalid pagination, category, price, and unsupported filters return 400", async () => {
  let repositoryCalls = 0;
  const repository = createRepository({
    listActive: async () => {
      repositoryCalls += 1;
      return { products: [], total: 0 };
    },
  });
  const invalidQueries = [
    "page=0",
    "page=1.5",
    "page=9007199254740992",
    "limit=101",
    "limit=1&limit=2",
    "category=unknown",
    "color=cream",
    "size=Tiny",
    "minPrice=20",
    "minPrice=2000&maxPrice=1000&currency=PKR",
    "minPrice=-1&currency=PKR",
    "currency=US",
  ];

  await withServer(repository, async (baseUrl) => {
    for (const query of invalidQueries) {
      const response = await fetch(`${baseUrl}/api/products?${query}`);
      const body = await response.json();

      assert.equal(response.status, 400, query);
      assert.equal(typeof body.error.code, "string", query);
      assert.equal(typeof body.error.message, "string", query);
    }

    assert.equal(repositoryCalls, 0);
  });
});

test("product detail returns the active product", async () => {
  let receivedSlug: string | undefined;
  const repository = createRepository({
    findActiveBySlug: async (slug) => {
      receivedSlug = slug;
      return activeProduct;
    },
  });

  await withServer(repository, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/products/sample-pillow`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { product: activeProduct });
    assert.equal(receivedSlug, "sample-pillow");
  });
});

test("unknown and malformed product slugs return safe errors", async () => {
  let repositoryCalls = 0;
  const repository = createRepository({
    findActiveBySlug: async () => {
      repositoryCalls += 1;
      return null;
    },
  });

  await withServer(repository, async (baseUrl) => {
    const missingResponse = await fetch(
      `${baseUrl}/api/products/missing-product`,
    );
    assert.equal(missingResponse.status, 404);
    assert.deepEqual(await missingResponse.json(), {
      error: { code: "PRODUCT_NOT_FOUND", message: "Product not found." },
    });

    const invalidResponse = await fetch(`${baseUrl}/api/products/Bad%20Slug`);
    assert.equal(invalidResponse.status, 400);
    assert.deepEqual(await invalidResponse.json(), {
      error: { code: "INVALID_SLUG", message: "The product slug is invalid." },
    });

    assert.equal(repositoryCalls, 1);
  });
});

test("database failures return a generic server error without internal details", async () => {
  const secretDetail = "mongodb://private-user:secret@internal-host";
  const repository = createRepository({
    listActive: async () => {
      throw new Error(secretDetail);
    },
  });

  await withServer(repository, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/products`);
    const body = await response.text();

    assert.equal(response.status, 500);
    assert.deepEqual(JSON.parse(body), {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred.",
      },
    });
    assert.equal(body.includes(secretDetail), false);
  });
});
