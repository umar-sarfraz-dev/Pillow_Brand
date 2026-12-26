import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { createApp } from "../app.ts";

async function withApp(fn: (baseUrl: string) => Promise<void>) {
  const app = createApp({ isDatabaseReady: () => true });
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

test("security headers, strict CORS, and NoSQL operator sanitization are enforced", async () => {
  await withApp(async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/api/health/live`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get("x-content-type-options"), "nosniff");
    assert.equal(healthRes.headers.get("x-frame-options"), "DENY");
    assert.equal(
      healthRes.headers.get("content-security-policy"),
      "default-src 'none'; frame-ancestors 'none'",
    );

    const blockedCors = await fetch(`${baseUrl}/api/health/live`, {
      headers: { Origin: "https://evil-attacker.example" },
    });
    assert.equal(blockedCors.status, 403);

    const allowedCors = await fetch(`${baseUrl}/api/health/live`, {
      headers: { Origin: "https://pillow-brand.vercel.app" },
    });
    assert.equal(allowedCors.status, 200);
    assert.equal(
      allowedCors.headers.get("access-control-allow-origin"),
      "https://pillow-brand.vercel.app",
    );

    // $ne injection payload should be stripped before reaching auth validation
    const injectionRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: { $ne: "" },
        password: { $gt: "" },
      }),
    });
    assert.equal(injectionRes.status, 400);
  });
});
