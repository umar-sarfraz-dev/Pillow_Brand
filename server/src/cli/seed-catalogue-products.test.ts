import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  catalogueProductSeeds,
  runCatalogueProductSeedCli,
  seedCatalogueProducts,
  type CatalogueProductSeedRepository,
} from "./seed-catalogue-products.ts";

function createRepository(
  existing: Array<{ slug: string; images?: Array<{ url: string }> }> = [],
) {
  let inserted: Parameters<
    CatalogueProductSeedRepository["insertMissing"]
  >[0] = [];
  const repository: CatalogueProductSeedRepository = {
    findExisting: async () => existing,
    insertMissing: async (products) => {
      inserted = products;
      return products.length;
    },
    countProducts: async () => existing.length + inserted.length,
  };
  return { repository, getInserted: () => inserted };
}

test("catalogue image seeds map only distinct, purchasability-incomplete product photos", async () => {
  const { repository, getInserted } = createRepository();
  const result = await seedCatalogueProducts(repository);

  assert.equal(result.inserted, 5);
  assert.equal(result.alreadyPresent, 0);
  assert.equal(result.skippedConflicts, 0);
  assert.equal(result.totalProducts, 5);
  assert.deepEqual(
    getInserted().map((product) => product.images?.[0]?.url),
    [
      "/images/optimized/bedsheet-product-shot.webp",
      "/images/optimized/pillow-cover-product-shot.webp",
      "/images/optimized/pillow-product-shot.webp",
      "/images/stacked-white-pillows.jpg",
      "/images/white-pillow-yellow-backdrop.jpg",
    ],
  );
  for (const product of getInserted()) {
    assert.equal(product.status, "active");
    assert.equal(product.detailsStatus, "coming-soon");
    assert.equal("price" in product, false);
    assert.equal("materials" in product, false);
    assert.equal("dimensions" in product, false);
    assert.equal("variants" in product, false);
  }
});

test("catalogue product seed is idempotent and preserves same-slug image records", async () => {
  const existing = catalogueProductSeeds.map((product) => ({
    slug: product.slug,
    images: [{ url: product.images?.[0]?.url ?? "" }],
  }));
  const { repository, getInserted } = createRepository(existing);
  const result = await seedCatalogueProducts(repository);

  assert.equal(result.inserted, 0);
  assert.equal(result.alreadyPresent, catalogueProductSeeds.length);
  assert.equal(result.skippedConflicts, 0);
  assert.equal(getInserted().length, 0);
});

test("catalogue product seed skips image conflicts without overwriting existing products", async () => {
  const existing = [
    {
      slug: "existing-real-product",
      images: [
        {
          url: "/images/bedsheet-product-shot.jpeg",
        },
      ],
    },
  ];
  const { repository, getInserted } = createRepository(existing);
  const result = await seedCatalogueProducts(repository);

  assert.equal(result.inserted, catalogueProductSeeds.length - 1);
  assert.equal(result.skippedConflicts, 1);
  assert.equal(
    getInserted().some((product) => product.slug === existing[0]?.slug),
    false,
  );
  assert.equal(
    getInserted().some(
      (product) => product.slug === catalogueProductSeeds[0]?.slug,
    ),
    false,
  );
});

test("every selected catalogue image path exists", async () => {
  const repositoryRoot = resolve(
    dirname(fileURLToPath(import.meta.url)),
    "../../../",
  );
  for (const product of catalogueProductSeeds) {
    const imagePath = product.images?.[0]?.url;
    assert(imagePath);
    await access(resolve(repositoryRoot, "client/public", imagePath.slice(1)));
  }
});

test("catalogue seed refuses non-local MongoDB URIs before connecting", async () => {
  let connected = false;
  await assert.rejects(
    runCatalogueProductSeedCli({
      mongoUri: "mongodb://remote-host:27017/pillow",
      connect: async () => {
        connected = true;
      },
      disconnect: async () => {},
      seed: async () => ({
        inserted: 0,
        alreadyPresent: 0,
        skippedConflicts: 0,
        totalProducts: 0,
      }),
    }),
    /Refusing to seed catalogue products/,
  );
  assert.equal(connected, false);
});
