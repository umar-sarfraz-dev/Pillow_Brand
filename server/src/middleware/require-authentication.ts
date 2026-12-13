import type { NextFunction, Request, Response } from "express";
import type { PublicUser } from "../auth/types.ts";
import type { AuthRepository } from "../repositories/auth.ts";
import { readSessionToken } from "../security/session-cookie.ts";

declare global {
  namespace Express {
    interface Request {
      authenticatedUser?: PublicUser;
    }
  }
}

function sendUnauthorized(response: Response) {
  response.status(401).json({
    error: {
      code: "UNAUTHENTICATED",
      message: "Authentication is required.",
    },
  });
}

export function requireAuthentication(repository: AuthRepository) {
  return async (
    request: Request,
    response: Response,
    next: NextFunction,
  ) => {
    const token = readSessionToken(request.headers.cookie);
    if (!token) {
      sendUnauthorized(response);
      return;
    }

    const user = await repository.findUserBySessionToken(token);
    if (!user) {
      sendUnauthorized(response);
      return;
    }

    request.authenticatedUser = user;
    next();
  };
}
