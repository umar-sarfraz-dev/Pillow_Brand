import mongoose, { Schema } from "mongoose";
import type { UserRole } from "../auth/types.ts";
import { PASSWORD_HASH_PATTERN } from "../security/password.ts";

const userRoles: Record<UserRole, true> = {
  customer: true,
  admin: true,
  staff: true,
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface User {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export const userSchema = new Schema<User>(
  {
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 120 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: EMAIL_PATTERN,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
      match: PASSWORD_HASH_PATTERN,
    },
    role: {
      type: String,
      required: true,
      enum: Object.keys(userRoles),
      default: "customer",
    },
  },
  {
    timestamps: true,
    strict: "throw",
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform(_document, returnedObject) {
        Reflect.set(returnedObject, "id", returnedObject._id.toString());
        Reflect.deleteProperty(returnedObject, "_id");
        Reflect.deleteProperty(returnedObject, "passwordHash");
        Reflect.deleteProperty(returnedObject, "createdAt");
        Reflect.deleteProperty(returnedObject, "updatedAt");
      },
    },
  },
);

userSchema.index({ email: 1 }, { unique: true });

export const UserModel = mongoose.model<User>("User", userSchema);
