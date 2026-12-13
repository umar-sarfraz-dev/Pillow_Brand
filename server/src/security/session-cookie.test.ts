import assert from "node:assert/strict";
import test from "node:test";
import {
  SESSION_MAX_AGE_SECONDS,
  serializeSessionCookie,
} from "./session-cookie.ts";

test("session cookies are HttpOnly, SameSite Lax, and Secure only when requested", () => {
  const token = "A".repeat(43);
  const developmentCookie = serializeSessionCookie(token, false);
  const productionCookie = serializeSessionCookie(token, true);

  assert.match(developmentCookie, /HttpOnly/);
  assert.match(developmentCookie, /SameSite=Lax/);
  assert.match(developmentCookie, /Path=\//);
  assert.match(
    developmentCookie,
    new RegExp(`Max-Age=${SESSION_MAX_AGE_SECONDS}`),
  );
  assert.doesNotMatch(developmentCookie, /Secure/);
  assert.match(productionCookie, /; Secure$/);
});
