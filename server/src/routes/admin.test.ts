import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, request as httpRequest } from "node:http";
import test from "node:test";
import { createApp } from "../app.ts";
import type { PublicUser } from "../auth/types.ts";
import type { AuthRepository } from "../repositories/auth.ts";

const SESSION_TOKEN = "A".repeat(43);

const users: Record<string, PublicUser> = {
  customer: {
    id: "customer-id",
    name: "Customer Name",
    email: "customer@example.com",
    role: "customer",
  },
  staff: {
    id: "staff-id",
    name: "Staff Name",
    email: "staff@example.com",
    role: "staff",
  },
  admin: {
    id: "admin-id",
    name: "Admin Name",
    email: "admin@example.com",
    role: "admin",
  },
};

async function withServer(
  repository: AuthRepository,
  run: (baseUrl: string) => Promise<void>,
) {
  const server = createServer(
    createApp({
      isDatabaseReady: () => true,
      authRepository: repository,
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

function createRepository(): AuthRepository {
  return {
    findUserByEmail: async () => null,
    createCustomer: async () => users.customer!,
    createSession: async () => SESSION_TOKEN,
    findUserBySessionToken: async (token) => {
      if (token === "B".repeat(43)) return users.customer!;
      if (token === "C".repeat(43)) return users.staff!;
      if (token === SESSION_TOKEN) return users.admin!;
      return null;
    },
    revokeSessionByToken: async () => {},
  };
}

function getAdminAccess(
  baseUrl: string,
  token?: string,
  headers: HeadersInit = {},
  query = "",
) {
  return fetch(`${baseUrl}/api/admin/access${query}`, {
    headers: {
      ...(token ? { Cookie: `pillow_session=${token}` } : {}),
      ...headers,
    },
  });
}

function getAdminAccessWithRoleBody(baseUrl: string, token: string) {
  const body = JSON.stringify({ role: "admin" });

  return new Promise<{ status: number; body: unknown }>((resolve, reject) => {
    const request = httpRequest(
      `${baseUrl}/api/admin/access?role=admin`,
      {
        method: "GET",
        headers: {
          Cookie: `pillow_session=${token}`,
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
          "X-Role": "admin",
        },
      },
      (response) => {
        let responseBody = "";
        response.setEncoding("utf8");
        response.on("data", (chunk: string) => {
          responseBody += chunk;
        });
        response.on("end", () => {
          try {
            resolve({
              status: response.statusCode ?? 0,
              body: JSON.parse(responseBody),
            });
          } catch (error) {
            reject(error);
          }
        });
      },
    );

    request.on("error", reject);
    request.end(body);
  });
}

test("admin access requires authentication and returns 401 for invalid or expired sessions", async () => {
  await withServer(createRepository(), async (baseUrl) => {
    const responses = [
      await getAdminAccess(baseUrl),
      await getAdminAccess(baseUrl, "invalid"),
      await getAdminAccess(baseUrl, "D".repeat(43)),
    ];

    for (const response of responses) {
      assert.equal(response.status, 401);
      assert.deepEqual(await response.json(), {
        error: {
          code: "UNAUTHENTICATED",
          message: "Authentication is required.",
        },
      });
    }
  });
});

test("customer role receives 403 even when request fields claim admin", async () => {
  await withServer(createRepository(), async (baseUrl) => {
    const response = await getAdminAccess(
      baseUrl,
      "B".repeat(43),
      {
        "X-Role": "admin",
        "X-User-Role": "admin",
      },
      "?role=admin",
    );

    assert.equal(response.status, 403);
    assert.deepEqual(await response.json(), {
      error: {
        code: "FORBIDDEN",
        message: "You do not have permission to access this resource.",
      },
    });

    const bodyResponse = await getAdminAccessWithRoleBody(
      baseUrl,
      "B".repeat(43),
    );
    assert.equal(bodyResponse.status, 403);
    assert.deepEqual(bodyResponse.body, {
      error: {
        code: "FORBIDDEN",
        message: "You do not have permission to access this resource.",
      },
    });
  });
});

test("staff role is not permitted on the admin-only endpoint", async () => {
  await withServer(createRepository(), async (baseUrl) => {
    const response = await getAdminAccess(baseUrl, "C".repeat(43));

    assert.equal(response.status, 403);
    assert.deepEqual(await response.json(), {
      error: {
        code: "FORBIDDEN",
        message: "You do not have permission to access this resource.",
      },
    });
  });
});

test("admin receives only a minimal safe access confirmation", async () => {
  await withServer(createRepository(), async (baseUrl) => {
    const response = await getAdminAccess(baseUrl, SESSION_TOKEN);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body, { access: "granted" });
    assert.equal("user" in body, false);
    assert.equal("passwordHash" in body, false);
    assert.equal("tokenHash" in body, false);
    assert.equal(response.headers.get("cache-control"), "no-store");
  });
});
