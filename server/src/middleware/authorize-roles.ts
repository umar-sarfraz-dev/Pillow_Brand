import type { NextFunction, Request, Response } from "express";
import type { UserRole } from "../auth/types.ts";

function sendUnauthorized(response: Response) {
  response.status(401).json({
    error: {
      code: "UNAUTHENTICATED",
      message: "Authentication is required.",
    },
  });
}

function sendForbidden(response: Response) {
  response.status(403).json({
    error: {
      code: "FORBIDDEN",
      message: "You do not have permission to access this resource.",
    },
  });
}

export function authorizeRoles(...permittedRoles: readonly UserRole[]) {
  return (
    request: Request,
    response: Response,
    next: NextFunction,
  ) => {
    const user = request.authenticatedUser;
    if (!user) {
      sendUnauthorized(response);
      return;
    }

    if (!permittedRoles.includes(user.role)) {
      sendForbidden(response);
      return;
    }

    next();
  };
}
