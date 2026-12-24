import assert from "node:assert/strict";
import test from "node:test";
import { verifyPassword } from "../security/password.ts";
import {
  bootstrapAdmin,
  runBootstrapCli,
  type AdminBootstrapStore,
} from "./bootstrap-admin.ts";

function createInMemoryStore(
  initialUsers: Array<{ email: string; role: "customer" | "staff" | "admin" }> = [],
) {
  const users = [...initialUsers];
  let createdRecord:
    | { name: string; email: string; passwordHash: string; role: "admin" }
    | undefined;

  const store: AdminBootstrapStore = {
    hasAdmin: async () => users.some((user) => user.role === "admin"),
    hasUserWithEmail: async (email) =>
      users.some((user) => user.email === email),
    createAdmin: async ({ name, email, passwordHash }) => {
      createdRecord = { name, email, passwordHash, role: "admin" };
      users.push({ email, role: "admin" });
      return {
        id: "admin-1",
        name,
        email,
        role: "admin",
      };
    },
  };

  return {
    store,
    getCreatedRecord: () => createdRecord,
    getUsers: () => users,
  };
}

test("bootstrapAdmin creates the first admin with normalized email and scrypt hash", async () => {
  const { store, getCreatedRecord } = createInMemoryStore();
  const password = "strong-operator-password-123";

  const created = await bootstrapAdmin(
    {
      name: "  Pillow Operator  ",
      email: "  Admin@Pillow.Test ",
      password,
    },
    store,
  );

  assert.equal(created.role, "admin");
  assert.equal(created.email, "admin@pillow.test");
  assert.equal(created.name, "Pillow Operator");

  const stored = getCreatedRecord();
  assert(stored);
  assert.notEqual(stored.passwordHash, password);
  assert.equal(await verifyPassword(password, stored.passwordHash), true);
});

test("bootstrapAdmin refuses when an admin account already exists", async () => {
  const { store, getUsers } = createInMemoryStore([
    { email: "existing-admin@pillow.test", role: "admin" },
  ]);

  await assert.rejects(
    () =>
      bootstrapAdmin(
        {
          name: "Second Admin",
          email: "second@pillow.test",
          password: "strong-operator-password-123",
        },
        store,
      ),
    /already exists/i,
  );

  assert.equal(getUsers().length, 1);
});

test("bootstrapAdmin never promotes an existing customer or staff account", async () => {
  const { store, getUsers } = createInMemoryStore([
    { email: "customer@pillow.test", role: "customer" },
    { email: "staff@pillow.test", role: "staff" },
  ]);

  await assert.rejects(
    () =>
      bootstrapAdmin(
        {
          name: "Customer Promote Attempt",
          email: "CUSTOMER@pillow.test",
          password: "strong-operator-password-123",
        },
        store,
      ),
    /will not be modified/i,
  );

  assert.deepEqual(getUsers(), [
    { email: "customer@pillow.test", role: "customer" },
    { email: "staff@pillow.test", role: "staff" },
  ]);
});

test("bootstrapAdmin rejects invalid emails and weak or oversized passwords", async () => {
  const { store } = createInMemoryStore();

  await assert.rejects(
    () =>
      bootstrapAdmin(
        {
          name: "Operator",
          email: "not-an-email",
          password: "strong-operator-password-123",
        },
        store,
      ),
    /valid admin email/i,
  );

  await assert.rejects(
    () =>
      bootstrapAdmin(
        {
          name: "Operator",
          email: "admin@pillow.test",
          password: "short-pass",
        },
        store,
      ),
    /12 and 128 characters/i,
  );

  await assert.rejects(
    () =>
      bootstrapAdmin(
        {
          name: "Operator",
          email: "admin@pillow.test",
          password: "a".repeat(129),
        },
        store,
      ),
    /12 and 128 characters/i,
  );
});

test("runBootstrapCli handles missing URI, connection failures, and always disconnects without logging secrets", async () => {
  await assert.rejects(
    () => runBootstrapCli({ mongoUri: "" }),
    /MONGODB_URI is required/i,
  );

  await assert.rejects(
    () =>
      runBootstrapCli({
        mongoUri: "mongodb://127.0.0.1:27017/pillow",
        connect: async () => {
          throw new Error("Connection refused");
        },
        disconnect: async () => {},
      }),
    /Connection refused/,
  );

  let disconnected = false;
  const logs: string[] = [];
  const secretPassword = "very-secret-operator-password";
  const { store } = createInMemoryStore();

  const created = await runBootstrapCli({
    mongoUri: "mongodb://127.0.0.1:27017/pillow",
    connect: async () => {},
    disconnect: async () => {
      disconnected = true;
    },
    promptInput: async () => ({
      name: "Operator",
      email: "admin@pillow.test",
      password: secretPassword,
    }),
    store,
    logInfo: (message) => logs.push(message),
  });

  assert.equal(created.email, "admin@pillow.test");
  assert.equal(disconnected, true);
  assert.equal(logs.length, 1);
  assert.equal(logs[0]?.includes(secretPassword), false);
  assert.equal(logs[0]?.includes("scrypt$"), false);

  let disconnectedOnFailure = false;
  await assert.rejects(
    () =>
      runBootstrapCli({
        mongoUri: "mongodb://127.0.0.1:27017/pillow",
        connect: async () => {},
        disconnect: async () => {
          disconnectedOnFailure = true;
        },
        promptInput: async () => ({
          name: "Operator",
          email: "admin@pillow.test",
          password: secretPassword,
        }),
        store,
      }),
    /already exists/i,
  );
  assert.equal(disconnectedOnFailure, true);
});
