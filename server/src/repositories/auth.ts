import { createHash, randomBytes } from "node:crypto";
import { Types } from "mongoose";
import { AuthSessionModel } from "../models/auth-session.ts";
import { UserModel } from "../models/user.ts";
import { SESSION_MAX_AGE_SECONDS } from "../security/session-cookie.ts";
import type { PublicUser, RegistrationInput } from "../auth/types.ts";

export interface CredentialUser extends PublicUser {
  passwordHash: string;
}

export interface AuthRepository {
  findUserByEmail(email: string): Promise<CredentialUser | null>;
  createCustomer(
    input: RegistrationInput & { passwordHash: string },
  ): Promise<PublicUser>;
  createSession(userId: string): Promise<string>;
  findUserBySessionToken(token: string): Promise<PublicUser | null>;
  revokeSessionByToken(token: string): Promise<void>;
}

const SESSION_LIFETIME_MS = SESSION_MAX_AGE_SECONDS * 1000;

function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function toPublicUser(user: {
  _id: Types.ObjectId;
  name: string;
  email: string;
  role: PublicUser["role"];
}): PublicUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export const authRepository: AuthRepository = {
  async findUserByEmail(email) {
    const user = await UserModel.findOne({
      email: email.trim().toLowerCase(),
    })
      .select("+passwordHash")
      .exec();

    if (!user) return null;

    return {
      ...toPublicUser(user),
      passwordHash: user.passwordHash,
    };
  },

  async createCustomer(input) {
    const user = await UserModel.create({
      name: input.name,
      email: input.email,
      passwordHash: input.passwordHash,
      role: "customer",
    });

    return toPublicUser(user);
  },

  async createSession(userId) {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);

    await AuthSessionModel.create({
      userId,
      tokenHash: hashSessionToken(token),
      expiresAt,
    });

    return token;
  },

  async findUserBySessionToken(token) {
    const session = await AuthSessionModel.findOne({
      tokenHash: hashSessionToken(token),
      expiresAt: { $gt: new Date() },
    })
      .select("userId")
      .exec();

    if (!session) return null;

    const user = await UserModel.findById(session.userId)
      .select("name email role")
      .exec();

    return user ? toPublicUser(user) : null;
  },

  async revokeSessionByToken(token) {
    await AuthSessionModel.deleteOne({
      tokenHash: hashSessionToken(token),
    }).exec();
  },
};
