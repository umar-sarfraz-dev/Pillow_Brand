import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, verifyPassword } from "./password.ts";

test("scrypt password hashes verify only the original password", async () => {
  const password = "correct horse battery staple";
  const encodedHash = await hashPassword(password);

  assert.match(encodedHash, /^scrypt\$32768\$8\$1\$/);
  assert.equal(await verifyPassword(password, encodedHash), true);
  assert.equal(await verifyPassword("different password value", encodedHash), false);
  assert.equal(await verifyPassword(password, "plaintext-password"), false);
});

test("password hashing uses a fresh salt for each hash", async () => {
  const firstHash = await hashPassword("correct horse battery staple");
  const secondHash = await hashPassword("correct horse battery staple");

  assert.notEqual(firstHash, secondHash);
  assert.equal(await verifyPassword("correct horse battery staple", secondHash), true);
});
