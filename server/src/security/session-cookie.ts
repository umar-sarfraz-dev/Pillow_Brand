import type { Response } from "express";

export const SESSION_COOKIE_NAME = "pillow_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60; // 1 hour

const SESSION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function serializeSessionCookie(
  token: string,
  secure = process.env.NODE_ENV === "production",
) {
  const secureAttribute = secure ? "; Secure" : "";
  return `${SESSION_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_SECONDS}${secureAttribute}`;
}

export function serializeClearedSessionCookie(
  secure = process.env.NODE_ENV === "production",
) {
  const secureAttribute = secure ? "; Secure" : "";
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureAttribute}`;
}

export function readSessionToken(cookieHeader: string | undefined) {
  if (!cookieHeader) return null;

  const matches = cookieHeader
    .split(";")
    .map((cookie) => cookie.trim())
    .filter((cookie) => cookie.startsWith(`${SESSION_COOKIE_NAME}=`));

  if (matches.length !== 1) return null;
  const token = matches[0]?.slice(SESSION_COOKIE_NAME.length + 1);
  return token && SESSION_TOKEN_PATTERN.test(token) ? token : null;
}

export function setSessionCookie(response: Response, token: string) {
  response.append("Set-Cookie", serializeSessionCookie(token));
}

export function clearSessionCookie(response: Response) {
  response.append("Set-Cookie", serializeClearedSessionCookie());
}
