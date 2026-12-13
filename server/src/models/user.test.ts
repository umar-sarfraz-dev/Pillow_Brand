import assert from "node:assert/strict";
import test from "node:test";
import { UserModel, userSchema } from "./user.ts";
import { hashPassword } from "../security/password.ts";

test("user schema normalizes email and defaults new accounts to customer", async () => {
  const user = new UserModel({
    name: "  Customer Name  ",
    email: "  CUSTOMER@EXAMPLE.COM  ",
    passwordHash: await hashPassword("correct horse battery staple"),
  });

  await user.validate();

  assert.equal(user.name, "Customer Name");
  assert.equal(user.email, "customer@example.com");
  assert.equal(user.role, "customer");
});

test("user JSON serialization never exposes password hashes", async () => {
  const user = new UserModel({
    name: "Customer Name",
    email: "customer@example.com",
    passwordHash: await hashPassword("correct horse battery staple"),
  });

  await user.validate();
  const serializedUser = user.toJSON();

  assert.equal(Reflect.get(serializedUser, "id"), user._id.toString());
  assert.equal(serializedUser.role, "customer");
  assert.equal("passwordHash" in serializedUser, false);
  assert.equal("_id" in serializedUser, false);
  assert.equal("__v" in serializedUser, false);
  assert.equal("createdAt" in serializedUser, false);
  assert.equal("updatedAt" in serializedUser, false);
});

test("user schema requires an encoded password hash and declares unique email index", async () => {
  const user = new UserModel({
    name: "Customer Name",
    email: "customer@example.com",
    passwordHash: "plaintext-password",
  });

  await assert.rejects(user.validate(), (error: unknown) => {
    assert(error instanceof Error);
    assert.match(error.message, /passwordHash/);
    return true;
  });

  const emailIndex = userSchema
    .indexes()
    .find(([fields]) => "email" in fields);
  assert(emailIndex);
  assert.deepEqual(emailIndex[0], { email: 1 });
  assert.equal(emailIndex[1].unique, true);
});
