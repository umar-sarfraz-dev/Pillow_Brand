import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer, request as httpRequest, type Server } from "node:http";
import mongoose from "mongoose";
import test, { type TestContext } from "node:test";
import { createApp } from "../app.ts";
import { authRepository } from "../repositories/auth.ts";
import { AuthSessionModel } from "../models/auth-session.ts";
import { UserModel } from "../models/user.ts";
import { hashPassword, verifyPassword } from "../security/password.ts";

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
          "X-User-Role": "admin",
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

integrationTest(
  "database-backed authentication and admin authorization work with temporary users",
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

    const suffix = randomUUID();
    const email = `integration-${suffix}-customer@example.test`;
    const adminEmail = `integration-${suffix}-admin@example.test`;
    const staffEmail = `integration-${suffix}-staff@example.test`;
    const fixtureEmails = [email, adminEmail, staffEmail];
    const password = "integration-only password";
    let server: Server | undefined;

    try {
      assert.equal(
        await UserModel.countDocuments({}),
        0,
        "Auth integration tests require an empty local users collection.",
      );
      assert.equal(
        await AuthSessionModel.countDocuments({}),
        0,
        "Auth integration tests require an empty local sessions collection.",
      );
      await UserModel.init();
      await AuthSessionModel.init();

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

      const registrationResponse = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Integration Customer",
          email: email.toUpperCase(),
          password,
        }),
      });
      assert.equal(registrationResponse.status, 201);
      const registrationBody = await registrationResponse.json();
      assert.equal(registrationBody.user.email, email);
      assert.equal(registrationBody.user.role, "customer");
      assert.equal("passwordHash" in registrationBody.user, false);

      const user = await UserModel.findOne({ email })
        .select("+passwordHash")
        .exec();
      assert(user);
      assert.notEqual(user.passwordHash, password);
      assert.equal(await verifyPassword(password, user.passwordHash), true);

      const sessionCookie = registrationResponse.headers.get("set-cookie");
      assert(sessionCookie);
      const sessionToken = sessionCookie.match(
        /^pillow_session=([A-Za-z0-9_-]{43});/,
      )?.[1];
      assert(sessionToken);

      const session = await AuthSessionModel.findOne({ userId: user._id })
        .lean()
        .exec();
      assert(session);
      assert.notEqual(session.tokenHash, sessionToken);
      assert.equal(
        session.tokenHash,
        createHash("sha256").update(sessionToken).digest("hex"),
      );
      assert(session.expiresAt.getTime() > Date.now());

      const currentUserResponse = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: `pillow_session=${sessionToken}` },
      });
      assert.equal(currentUserResponse.status, 200);
      assert.deepEqual(await currentUserResponse.json(), {
        user: {
          id: user._id.toString(),
          name: "Integration Customer",
          email,
          role: "customer",
        },
      });

      const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
        }),
      });
      assert.equal(loginResponse.status, 200);

      const adminPasswordHash = await hashPassword(password);
      const admin = await UserModel.create({
        name: "Integration Admin",
        email: adminEmail,
        passwordHash: adminPasswordHash,
        role: "admin",
      });
      const adminSessionToken = await authRepository.createSession(admin.id);
      const adminSession = await AuthSessionModel.findOne({
        userId: admin._id,
      })
        .lean()
        .exec();
      assert(adminSession);

      const staff = await UserModel.create({
        name: "Integration Staff",
        email: staffEmail,
        passwordHash: await hashPassword(password),
        role: "staff",
      });
      const staffSessionToken = await authRepository.createSession(staff.id);

      const adminAccessResponse = await fetch(
        `${baseUrl}/api/admin/access`,
        {
          headers: { Cookie: `pillow_session=${adminSessionToken}` },
        },
      );
      const adminAccessBody = await adminAccessResponse.text();
      assert.equal(adminAccessResponse.status, 200);
      assert.deepEqual(JSON.parse(adminAccessBody), { access: "granted" });
      assert.equal(adminAccessResponse.headers.get("cache-control"), "no-store");
      assert.equal(adminAccessResponse.headers.get("set-cookie"), null);
      assert.equal(adminAccessBody.includes(adminPasswordHash), false);
      assert.equal(adminAccessBody.includes(password), false);
      assert.equal(adminAccessBody.includes(adminSessionToken), false);
      assert.equal(adminAccessBody.includes(adminSession.tokenHash), false);
      assert.equal(adminAccessBody.includes(adminEmail), false);

      const customerAccessResponse = await fetch(
        `${baseUrl}/api/admin/access`,
        { headers: { Cookie: `pillow_session=${sessionToken}` } },
      );
      assert.equal(customerAccessResponse.status, 403);
      assert.deepEqual(await customerAccessResponse.json(), {
        error: {
          code: "FORBIDDEN",
          message: "You do not have permission to access this resource.",
        },
      });

      const staffAccessResponse = await fetch(
        `${baseUrl}/api/admin/access`,
        { headers: { Cookie: `pillow_session=${staffSessionToken}` } },
      );
      assert.equal(staffAccessResponse.status, 403);
      assert.deepEqual(await staffAccessResponse.json(), {
        error: {
          code: "FORBIDDEN",
          message: "You do not have permission to access this resource.",
        },
      });

      const unauthenticatedResponse = await fetch(
        `${baseUrl}/api/admin/access`,
      );
      assert.equal(unauthenticatedResponse.status, 401);

      const invalidSessionResponse = await fetch(
        `${baseUrl}/api/admin/access`,
        { headers: { Cookie: "pillow_session=not-a-valid-token" } },
      );
      assert.equal(invalidSessionResponse.status, 401);

      const spoofedRoleResponse = await fetch(
        `${baseUrl}/api/admin/access?role=admin`,
        {
          headers: {
            Cookie: `pillow_session=${sessionToken}`,
            "X-Role": "admin",
            "X-User-Role": "admin",
          },
        },
      );
      assert.equal(spoofedRoleResponse.status, 403);

      const spoofedRoleBodyResponse = await getAdminAccessWithRoleBody(
        baseUrl,
        sessionToken,
      );
      assert.equal(spoofedRoleBodyResponse.status, 403);
      assert.deepEqual(spoofedRoleBodyResponse.body, {
        error: {
          code: "FORBIDDEN",
          message: "You do not have permission to access this resource.",
        },
      });

      const duplicateResponse = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Integration Customer",
          email,
          password,
        }),
      });
      assert.equal(duplicateResponse.status, 409);

      const expiredToken = randomBytes(32).toString("base64url");
      await AuthSessionModel.create({
        userId: user._id,
        tokenHash: createHash("sha256").update(expiredToken).digest("hex"),
        expiresAt: new Date(Date.now() - 1000),
      });
      const expiredSessionResponse = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: `pillow_session=${expiredToken}` },
      });
      assert.equal(expiredSessionResponse.status, 401);

      const expiredAdminAccessResponse = await fetch(
        `${baseUrl}/api/admin/access`,
        { headers: { Cookie: `pillow_session=${expiredToken}` } },
      );
      assert.equal(expiredAdminAccessResponse.status, 401);

      // Logout revokes only the matching session, preserves other sessions for the same user,
      // and handles already-revoked / expired sessions idempotently.
      const secondCustomerToken = await authRepository.createSession(user.id);

      const logoutResponse = await fetch(`${baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: { Cookie: `pillow_session=${sessionToken}` },
      });
      assert.equal(logoutResponse.status, 200);
      assert.deepEqual(await logoutResponse.json(), { loggedOut: true });
      const logoutCookie = logoutResponse.headers.get("set-cookie");
      assert(logoutCookie);
      assert.match(logoutCookie, /Max-Age=0/);
      assert.match(logoutCookie, /HttpOnly/);
      assert.match(logoutCookie, /SameSite=Lax/);

      const revokedMeResponse = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: `pillow_session=${sessionToken}` },
      });
      assert.equal(revokedMeResponse.status, 401);

      const secondSessionMeResponse = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: `pillow_session=${secondCustomerToken}` },
      });
      assert.equal(secondSessionMeResponse.status, 200);

      const alreadyRevokedLogout = await fetch(`${baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: { Cookie: `pillow_session=${sessionToken}` },
      });
      assert.equal(alreadyRevokedLogout.status, 200);
      assert.deepEqual(await alreadyRevokedLogout.json(), { loggedOut: true });

      const expiredLogout = await fetch(`${baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: { Cookie: `pillow_session=${expiredToken}` },
      });
      assert.equal(expiredLogout.status, 200);
      assert.deepEqual(await expiredLogout.json(), { loggedOut: true });
    } finally {
      try {
        if (server?.listening) await closeServer(server);
      } finally {
        try {
          const users = await UserModel.find({
            email: { $in: fixtureEmails },
          })
            .select("_id")
            .exec();
          if (users.length > 0) {
            await AuthSessionModel.deleteMany({
              userId: { $in: users.map(({ _id }) => _id) },
            });
          }
          await UserModel.deleteMany({ email: { $in: fixtureEmails } });
        } finally {
          await mongoose.disconnect();
        }
      }
    }
  },
);
