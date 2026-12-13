import mongoose, { Schema, Types } from "mongoose";

export interface AuthSession {
  userId: Types.ObjectId;
  tokenHash: string;
  expiresAt: Date;
}

export const authSessionSchema = new Schema<AuthSession>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    tokenHash: {
      type: String,
      required: true,
      match: /^[a-f0-9]{64}$/,
    },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, strict: "throw" },
);

authSessionSchema.index({ tokenHash: 1 }, { unique: true });
authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AuthSessionModel = mongoose.model<AuthSession>(
  "AuthSession",
  authSessionSchema,
);
