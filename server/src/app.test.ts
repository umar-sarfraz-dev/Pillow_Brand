import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import { createApp } from "./app.ts";

async function withServer(
  isDatabaseReady: boolean,
  run: (baseUrl: string) => Promise<void>,
) {
  const server = createServer(
    createApp({ isDatabaseReady: () => isDatabaseReady }),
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

test("liveness endpoint reports the process is running", async () => {
  await withServer(false, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/health/live`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ok" });
  });
});

test("readiness endpoint reports unavailable database connections", async () => {
  await withServer(false, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/health/ready`);

    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { status: "not_ready" });
  });
});

test("readiness endpoint reports a connected database", async () => {
  await withServer(true, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/health/ready`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ready" });
  });
});

test("unknown routes return a JSON 404", async () => {
  await withServer(true, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/missing`);

    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), {
      error: { code: "NOT_FOUND", message: "Not found." },
    });
  });
});
