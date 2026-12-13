import assert from "node:assert/strict";
import test from "node:test";
import { authSessionSchema } from "./auth-session.ts";

test("auth sessions index token hashes uniquely and expire by expiry date", () => {
  const indexes = authSessionSchema.indexes();
  const tokenIndex = indexes.find(([fields]) => "tokenHash" in fields);
  const expiryIndex = indexes.find(([fields]) => "expiresAt" in fields);

  assert(tokenIndex);
  assert.equal(tokenIndex[1].unique, true);
  assert(expiryIndex);
  assert.equal(expiryIndex[1].expireAfterSeconds, 0);
});
