import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import mongoose from "mongoose";
import test, { type TestContext } from "node:test";
import { createApp } from "../app.ts";
import { AuthSessionModel } from "../models/auth-session.ts";
import { UserModel } from "../models/user.ts";
import { hashPassword, verifyPassword } from "../security/password.ts";
import { bootstrapAdmin } from "./bootstrap-admin.ts";

const mongoUri = process.env.MONGODB_TEST_URI;
const integrationTest = mongoUri ? test : test.skip;

async function closeServer(server: Server) {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

integrationTest(
  "one-time admin bootstrap provisions first admin, blocks repeats, preserves roles, and keeps public registration customer-only",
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

    const existingAdmin = await UserModel.exists({ role: "admin" }).exec();
    if (existingAdmin) {
      await mongoose.disconnect();
      context.skip("Cannot run first-admin bootstrap test when an admin already exists.");
      return;
    }

    const suffix = randomUUID();
    const adminEmail = `bootstrap-admin-${suffix}@example.test`;
    const customerEmail = `bootstrap-customer-${suffix}@example.test`;
    const staffEmail = `bootstrap-staff-${suffix}@example.test`;
    const publicRegisterEmail = `bootstrap-public-${suffix}@example.test`;
    const fixtureEmails = [
      adminEmail,
      customerEmail,
      staffEmail,
      publicRegisterEmail,
    ];
    const adminPassword = "bootstrap-admin-password-123";
    let server: Server | undefined;

    try {
      // Seed existing customer and staff users to verify their roles remain untouched.
      await UserModel.create({
        name: "Existing Customer",
        email: customerEmail,
        passwordHash: await hashPassword("customer-password-123"),
        role: "customer",
      });
      await UserModel.create({
        name: "Existing Staff",
        email: staffEmail,
        passwordHash: await hashPassword("staff-password-123"),
        role: "staff",
      });

      // 1. Provision first admin
      const createdAdmin = await bootstrapAdmin({
        name: "First Operator",
        email: `  ${adminEmail.toUpperCase()} `,
        password: adminPassword,
      });
      assert.equal(createdAdmin.role, "admin");
      assert.equal(createdAdmin.email, adminEmail);

      // Verify password is stored as scrypt hash, never plaintext
      const storedAdmin = await UserModel.findOne({ email: adminEmail })
        .select("+passwordHash")
        .exec();
      assert(storedAdmin);
      assert.notEqual(storedAdmin.passwordHash, adminPassword);
      assert.equal(
        await verifyPassword(adminPassword, storedAdmin.passwordHash),
        true,
      );

      // 2. Second bootstrap attempt is refused
      await assert.rejects(
        () =>
          bootstrapAdmin({
            name: "Second Operator",
            email: `second-${suffix}@example.test`,
            password: "another-strong-password-123",
          }),
        /already exists/i,
      );

      // 3. Existing customer and staff roles remain unchanged
      const [customerAfter, staffAfter] = await Promise.all([
        UserModel.findOne({ email: customerEmail }).exec(),
        UserModel.findOne({ email: staffEmail }).exec(),
      ]);
      assert.equal(customerAfter?.role, "customer");
      assert.equal(staffAfter?.role, "staff");

      // 4. Public registration still creates only customer accounts and rejects role field
      const app = createApp({
        isDatabaseReady: () => mongoose.connection.readyState === 1,
      });
      server = createServer(app);
      server.listen(0, "127.0.0.1");
      await once(server, "listening");

      const address = server.address();
      assert(address && typeof address !== "string");
      const baseUrl = `http://127.0.0.1:${address.port}`;

      const rejectedAdminSignup = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Public Admin Attempt",
          email: publicRegisterEmail,
          password: "public-signup-password-123",
          role: "admin",
        }),
      });
      assert.equal(rejectedAdminSignup.status, 400);

      const publicSignup = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Public Customer",
          email: publicRegisterEmail,
          password: "public-signup-password-123",
        }),
      });
      assert.equal(publicSignup.status, 201);
      const signupBody = (await publicSignup.json()) as {
        user: { role: string };
      };
      assert.equal(signupBody.user.role, "customer");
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
        if (server) await closeServer(server);
        await mongoose.disconnect();
      }
    }
  },
);
