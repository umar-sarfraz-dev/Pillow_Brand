import assert from "node:assert/strict";
import test from "node:test";
import {
  SESSION_MAX_AGE_SECONDS,
  serializeClearedSessionCookie,
  serializeSessionCookie,
} from "./session-cookie.ts";

test("session cookies are HttpOnly, SameSite Lax, and Secure only when requested", () => {
  const token = "A".repeat(43);
  const developmentCookie = serializeSessionCookie(token, false);
  const productionCookie = serializeSessionCookie(token, true);

  assert.strictEqual(SESSION_MAX_AGE_SECONDS, 3600);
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

test("cleared session cookies expire immediately with matching security attributes", () => {
  const developmentCleared = serializeClearedSessionCookie(false);
  const productionCleared = serializeClearedSessionCookie(true);

  assert.match(developmentCleared, /^pillow_session=;/);
  assert.match(developmentCleared, /Path=\//);
  assert.match(developmentCleared, /HttpOnly/);
  assert.match(developmentCleared, /SameSite=Lax/);
  assert.match(developmentCleared, /Max-Age=0/);
  assert.doesNotMatch(developmentCleared, /Secure/);
  assert.match(productionCleared, /; Secure$/);
});
