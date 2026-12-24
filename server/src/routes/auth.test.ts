import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import { createApp } from "../app.ts";
import type { PublicUser } from "../auth/types.ts";
import type { AuthRepository, CredentialUser } from "../repositories/auth.ts";
import { hashPassword, verifyPassword } from "../security/password.ts";

const SESSION_TOKEN = "A".repeat(43);
const customer: PublicUser = {
  id: "customer-id",
  name: "Customer Name",
  email: "customer@example.com",
  role: "customer",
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

function createRepository(
  overrides: Partial<AuthRepository> = {},
): AuthRepository {
  return {
    findUserByEmail: async () => null,
    createCustomer: async () => customer,
    createSession: async () => SESSION_TOKEN,
    findUserBySessionToken: async () => null,
    revokeSessionByToken: async () => {},
    ...overrides,
  };
}

async function postJson(
  baseUrl: string,
  path: string,
  body: unknown,
  headers: HeadersInit = {},
) {
  return fetch(`${baseUrl}/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

test("registration hashes the password and returns only safe customer fields", async () => {
  let createdInput:
    | (Parameters<AuthRepository["createCustomer"]>[0])
    | undefined;
  const repository = createRepository({
    createCustomer: async (input) => {
      createdInput = input;
      return customer;
    },
  });

  await withServer(repository, async (baseUrl) => {
    const response = await postJson(baseUrl, "register", {
      name: "  Customer Name  ",
      email: " CUSTOMER@EXAMPLE.COM ",
      password: "correct horse battery staple",
    });
    const body = await response.json();
    const cookie = response.headers.get("set-cookie") ?? "";

    assert.equal(response.status, 201);
    assert.deepEqual(body, { user: customer });
    assert.equal("passwordHash" in body.user, false);
    assert.equal(createdInput?.name, "Customer Name");
    assert.equal(createdInput?.email, "customer@example.com");
    assert.notEqual(createdInput?.passwordHash, "correct horse battery staple");
    assert.equal(
      await verifyPassword(
        "correct horse battery staple",
        createdInput?.passwordHash ?? "",
      ),
      true,
    );
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);
    assert.match(cookie, /Path=\//i);
    assert.match(cookie, /Max-Age=604800/i);
    assert.match(cookie, new RegExp(`^pillow_session=${SESSION_TOKEN}`));
    assert.equal(response.headers.get("cache-control"), "no-store");
  });
});

test("registration rejects malformed input and attempts to choose a privileged role", async () => {
  let createCalls = 0;
  const repository = createRepository({
    createCustomer: async () => {
      createCalls += 1;
      return customer;
    },
  });
  const invalidBodies = [
    { name: "Customer", email: "not-an-email", password: "long enough password" },
    { name: "Customer", email: "customer@example.com", password: "short" },
    { name: " ", email: "customer@example.com", password: "long enough password" },
    {
      name: "Customer",
      email: "customer@example.com",
      password: "long enough password",
      role: "admin",
    },
    {
      name: "Customer",
      email: "customer@example.com",
      password: "long enough password",
      role: "staff",
    },
  ];

  await withServer(repository, async (baseUrl) => {
    for (const body of invalidBodies) {
      const response = await postJson(baseUrl, "register", body);
      assert.equal(response.status, 400);
      assert.deepEqual(await response.json(), {
        error: {
          code: "INVALID_REQUEST",
          message: "The request body is invalid.",
        },
      });
    }

    assert.equal(createCalls, 0);
  });
});

test("duplicate email registration returns a conflict response", async () => {
  const repository = createRepository({
    createCustomer: async () => {
      throw { code: 11000 };
    },
  });

  await withServer(repository, async (baseUrl) => {
    const response = await postJson(baseUrl, "register", {
      name: "Customer Name",
      email: "customer@example.com",
      password: "correct horse battery staple",
    });

    assert.equal(response.status, 409);
    assert.deepEqual(await response.json(), {
      error: {
        code: "EMAIL_ALREADY_REGISTERED",
        message: "An account with this email already exists.",
      },
    });
    assert.equal(response.headers.get("set-cookie"), null);
  });
});

test("login normalizes email and returns a safe user on valid credentials", async () => {
  const passwordHash = await hashPassword("correct horse battery staple");
  const credentialUser: CredentialUser = { ...customer, passwordHash };
  let requestedEmail: string | undefined;
  const repository = createRepository({
    findUserByEmail: async (email) => {
      requestedEmail = email;
      return credentialUser;
    },
  });

  await withServer(repository, async (baseUrl) => {
    const response = await postJson(baseUrl, "login", {
      email: " CUSTOMER@EXAMPLE.COM ",
      password: "correct horse battery staple",
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { user: customer });
    assert.equal(requestedEmail, "customer@example.com");
    assert.match(response.headers.get("set-cookie") ?? "", /HttpOnly/i);
  });
});

test("login uses the same error response for unknown email and wrong password", async () => {
  const passwordHash = await hashPassword("correct horse battery staple");
  const credentialUser: CredentialUser = { ...customer, passwordHash };
  const repository = createRepository({
    findUserByEmail: async (email) =>
      email === customer.email ? credentialUser : null,
  });

  await withServer(repository, async (baseUrl) => {
    const wrongPassword = await postJson(baseUrl, "login", {
      email: customer.email,
      password: "incorrect password value",
    });
    const unknownEmail = await postJson(baseUrl, "login", {
      email: "unknown@example.com",
      password: "incorrect password value",
    });

    assert.equal(wrongPassword.status, 401);
    assert.equal(unknownEmail.status, 401);
    const wrongPasswordBody = await wrongPassword.json();
    const unknownEmailBody = await unknownEmail.json();
    assert.deepEqual(wrongPasswordBody, unknownEmailBody);
  });
});

test("current-user middleware rejects missing, malformed, and expired sessions", async () => {
  let sessionLookups = 0;
  const repository = createRepository({
    findUserBySessionToken: async () => {
      sessionLookups += 1;
      return null;
    },
  });

  await withServer(repository, async (baseUrl) => {
    const responses = await Promise.all([
      fetch(`${baseUrl}/api/auth/me`),
      fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: "pillow_session=invalid" },
      }),
      fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: `pillow_session=${SESSION_TOKEN}` },
      }),
    ]);

    for (const response of responses) {
      assert.equal(response.status, 401);
      assert.deepEqual(await response.json(), {
        error: {
          code: "UNAUTHENTICATED",
          message: "Authentication is required.",
        },
      });
    }
    assert.equal(sessionLookups, 1);
  });
});

test("current-user middleware returns the safe user for a valid session", async () => {
  let requestedToken: string | undefined;
  const repository = createRepository({
    findUserBySessionToken: async (token) => {
      requestedToken = token;
      return customer;
    },
  });

  await withServer(repository, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: `pillow_session=${SESSION_TOKEN}` },
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { user: customer });
    assert.equal(requestedToken, SESSION_TOKEN);
  });
});

test("invalid JSON receives a safe client error", async () => {
  await withServer(createRepository(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{invalid",
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      error: { code: "INVALID_JSON", message: "The request body is not valid JSON." },
    });
  });
});

test("logout revokes valid session tokens and clears the cookie idempotently", async () => {
  const revokedTokens: string[] = [];
  const repository = createRepository({
    revokeSessionByToken: async (token) => {
      revokedTokens.push(token);
    },
  });

  await withServer(repository, async (baseUrl) => {
    const validResponse = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { Cookie: `pillow_session=${SESSION_TOKEN}` },
    });
    assert.equal(validResponse.status, 200);
    assert.deepEqual(await validResponse.json(), { loggedOut: true });
    assert.equal(validResponse.headers.get("cache-control"), "no-store");
    assert.deepEqual(revokedTokens, [SESSION_TOKEN]);

    const clearedCookie = validResponse.headers.get("set-cookie");
    assert(clearedCookie);
    assert.match(clearedCookie, /^pillow_session=;/);
    assert.match(clearedCookie, /Path=\//);
    assert.match(clearedCookie, /HttpOnly/);
    assert.match(clearedCookie, /SameSite=Lax/);
    assert.match(clearedCookie, /Max-Age=0/);

    const missingCookieResponse = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
    });
    assert.equal(missingCookieResponse.status, 200);
    assert.deepEqual(await missingCookieResponse.json(), { loggedOut: true });
    assert.match(
      missingCookieResponse.headers.get("set-cookie") ?? "",
      /Max-Age=0/,
    );

    const malformedCookieResponse = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { Cookie: "pillow_session=not-a-valid-token" },
    });
    assert.equal(malformedCookieResponse.status, 200);
    assert.deepEqual(await malformedCookieResponse.json(), { loggedOut: true });
    assert.deepEqual(revokedTokens, [SESSION_TOKEN]);
  });
});
