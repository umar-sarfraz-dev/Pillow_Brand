import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import type { ProductSample } from "../../../client/app/types/product-sample.ts";
import { createApp } from "../app.ts";
import type { ProductSampleReadRepository } from "../repositories/product-sample-read.ts";

const sample: ProductSample = {
  id: "sample-id",
  slug: "white-pillow",
  source: "sample",
  name: "White pillow",
  category: "Pillows",
  image: "/images/white-pillow.jpg",
  altText: "White pillow",
  detailsStatus: "coming-soon",
  purchasable: false,
};

async function withServer(
  isDevelopment: boolean,
  repository: ProductSampleReadRepository,
  run: (baseUrl: string) => Promise<void>,
) {
  const server = createServer(
    createApp({
      isDatabaseReady: () => true,
      isDevelopment,
      productSampleRepository: repository,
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

test("development sample endpoint returns only non-purchasable sample records", async () => {
  let repositoryCalls = 0;
  const repository: ProductSampleReadRepository = {
    list: async () => {
      repositoryCalls += 1;
      return [sample];
    },
  };

  await withServer(true, repository, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/dev/product-samples`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { samples: [sample] });
    assert.equal(repositoryCalls, 1);
  });
});

test("development sample endpoint is not mounted outside development", async () => {
  let repositoryCalls = 0;
  const repository: ProductSampleReadRepository = {
    list: async () => {
      repositoryCalls += 1;
      return [sample];
    },
  };

  await withServer(false, repository, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/dev/product-samples`);

    assert.equal(response.status, 404);
    assert.equal(repositoryCalls, 0);
  });
});
