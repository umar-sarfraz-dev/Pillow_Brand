import { Router, type Response } from "express";
import type {
  PublicUser,
  RegistrationInput,
  UserCredentials,
} from "../auth/types.ts";
import { requireAuthentication } from "../middleware/require-authentication.ts";
import { authRepository } from "../repositories/auth.ts";
import type { AuthRepository } from "../repositories/auth.ts";
import { hashPassword, verifyPassword } from "../security/password.ts";
import {
  clearSessionCookie,
  readSessionToken,
  setSessionCookie,
} from "../security/session-cookie.ts";

const EMAIL_PATTERN =
  /^[^\s@]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const DUMMY_PASSWORD_HASH = `scrypt$32768$8$1$${Buffer.alloc(16).toString("base64url")}$${Buffer.alloc(64).toString("base64url")}`;
const REGISTRATION_KEYS = new Set(["name", "email", "password"]);
const LOGIN_KEYS = new Set(["email", "password"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(body: Record<string, unknown>, allowedKeys: Set<string>) {
  return Object.keys(body).every((key) => allowedKeys.has(key));
}

function normalizeEmail(value: unknown) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && EMAIL_PATTERN.test(email) ? email : null;
}

function parseRegistration(body: unknown): RegistrationInput | null {
  if (!isRecord(body) || !hasOnlyKeys(body, REGISTRATION_KEYS)) return null;

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = normalizeEmail(body.email);
  const password = body.password;

  if (
    name.length === 0 ||
    name.length > 120 ||
    !email ||
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 128
  ) {
    return null;
  }

  return { name, email, password };
}

function parseCredentials(body: unknown): UserCredentials | null {
  if (!isRecord(body) || !hasOnlyKeys(body, LOGIN_KEYS)) return null;

  const email = normalizeEmail(body.email);
  const password = body.password;
  if (
    !email ||
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 128
  ) {
    return null;
  }

  return { email, password };
}

function sendInvalidRequest(response: Response) {
  response.status(400).json({
    error: {
      code: "INVALID_REQUEST",
      message: "The request body is invalid.",
    },
  });
}

function isDuplicateKeyError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

function sendInvalidCredentials(response: Response) {
  response.status(401).json({
    error: {
      code: "INVALID_CREDENTIALS",
      message: "Email or password is incorrect.",
    },
  });
}

function sendAuthenticatedResponse(
  response: Response,
  user: PublicUser,
  token: string,
  status: number,
) {
  setSessionCookie(response, token);
  response.status(status).json({ user });
}

export function createAuthRouter(repository: AuthRepository = authRepository) {
  const router = Router();
  router.use((_request, response, next) => {
    response.set("Cache-Control", "no-store");
    next();
  });

  router.post("/register", async (request, response) => {
    const input = parseRegistration(request.body);
    if (!input) {
      sendInvalidRequest(response);
      return;
    }

    const passwordHash = await hashPassword(input.password);
    let user: PublicUser;
    try {
      user = await repository.createCustomer({ ...input, passwordHash });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        response.status(409).json({
          error: {
            code: "EMAIL_ALREADY_REGISTERED",
            message: "An account with this email already exists.",
          },
        });
        return;
      }

      throw error;
    }

    const token = await repository.createSession(user.id);
    sendAuthenticatedResponse(response, user, token, 201);
  });

  router.post("/login", async (request, response) => {
    const credentials = parseCredentials(request.body);
    if (!credentials) {
      sendInvalidRequest(response);
      return;
    }

    const user = await repository.findUserByEmail(credentials.email);
    const passwordMatches = await verifyPassword(
      credentials.password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );
    if (!user || !passwordMatches) {
      sendInvalidCredentials(response);
      return;
    }

    const token = await repository.createSession(user.id);
    sendAuthenticatedResponse(
      response,
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      token,
      200,
    );
  });

  router.get(
    "/me",
    requireAuthentication(repository),
    (request, response) => {
      const user = request.authenticatedUser;
      if (!user) {
        response.status(401).json({
          error: {
            code: "UNAUTHENTICATED",
            message: "Authentication is required.",
          },
        });
        return;
      }

      response.status(200).json({ user });
    },
  );

  router.post("/logout", async (request, response) => {
    const token = readSessionToken(request.headers.cookie);
    if (token) {
      await repository.revokeSessionByToken(token);
    }

    clearSessionCookie(response);
    response.status(200).json({ loggedOut: true });
  });

  return router;
}
