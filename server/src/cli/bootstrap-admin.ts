import { createInterface } from "node:readline/promises";
import { pathToFileURL } from "node:url";
import mongoose from "mongoose";
import { UserModel } from "../models/user.ts";
import { hashPassword } from "../security/password.ts";

const EMAIL_PATTERN =
  /^[^\s@]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;

export interface AdminBootstrapInput {
  name: string;
  email: string;
  password: string;
}

export interface AdminBootstrapStore {
  hasAdmin(): Promise<boolean>;
  hasUserWithEmail(email: string): Promise<boolean>;
  createAdmin(input: {
    name: string;
    email: string;
    passwordHash: string;
  }): Promise<{ id: string; name: string; email: string; role: "admin" }>;
}

export const mongoAdminBootstrapStore: AdminBootstrapStore = {
  async hasAdmin() {
    const existing = await UserModel.exists({ role: "admin" }).exec();
    return existing !== null;
  },

  async hasUserWithEmail(email) {
    const existing = await UserModel.exists({ email }).exec();
    return existing !== null;
  },

  async createAdmin({ name, email, passwordHash }) {
    const user = await UserModel.create({
      name,
      email,
      passwordHash,
      role: "admin",
    });

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: "admin",
    };
  },
};

export function validateBootstrapInput(input: AdminBootstrapInput) {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (name.length === 0 || name.length > 120) {
    throw new Error("Admin name must be between 1 and 120 characters.");
  }

  const email =
    typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (email.length === 0 || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new Error("A valid admin email address is required.");
  }

  if (
    typeof input.password !== "string" ||
    input.password.length < MIN_PASSWORD_LENGTH ||
    input.password.length > MAX_PASSWORD_LENGTH
  ) {
    throw new Error(
      `Admin password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
    );
  }

  return { name, email, password: input.password };
}

export async function bootstrapAdmin(
  input: AdminBootstrapInput,
  store: AdminBootstrapStore = mongoAdminBootstrapStore,
) {
  const validated = validateBootstrapInput(input);

  if (await store.hasAdmin()) {
    throw new Error(
      "An admin account already exists. One-time bootstrap cannot run again.",
    );
  }

  if (await store.hasUserWithEmail(validated.email)) {
    throw new Error(
      "An existing account already uses this email and will not be modified.",
    );
  }

  const passwordHash = await hashPassword(validated.password);
  return store.createAdmin({
    name: validated.name,
    email: validated.email,
    passwordHash,
  });
}

async function promptHiddenLine(promptText: string): Promise<string> {
  if (!process.stdin.isTTY) {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    try {
      return await rl.question(promptText);
    } finally {
      rl.close();
    }
  }

  process.stdout.write(promptText);

  return new Promise<string>((resolve, reject) => {
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;
    let value = "";

    const cleanup = () => {
      stdin.off("data", onData);
      stdin.setRawMode(wasRaw);
      stdin.pause();
    };

    const onData = (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      for (const char of text) {
        if (char === "\r" || char === "\n") {
          cleanup();
          process.stdout.write("\n");
          resolve(value);
          return;
        }
        if (char === "\u0003") {
          cleanup();
          process.stdout.write("\n");
          reject(new Error("Bootstrap cancelled by operator."));
          return;
        }
        if (char === "\u007f" || char === "\b") {
          value = value.slice(0, -1);
          continue;
        }
        value += char;
      }
    };

    stdin.setRawMode(true);
    stdin.resume();
    stdin.on("data", onData);
  });
}

async function promptBootstrapInput(): Promise<AdminBootstrapInput> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  let name = "";
  let email = "";
  try {
    name = await rl.question("Admin name: ");
    email = await rl.question("Admin email: ");
  } finally {
    rl.close();
  }

  const password = await promptHiddenLine("Admin password (12-128 chars): ");
  const confirmPassword = await promptHiddenLine("Confirm admin password: ");

  if (password !== confirmPassword) {
    throw new Error("Admin passwords do not match.");
  }

  return { name, email, password };
}

export async function runBootstrapCli(options?: {
  mongoUri?: string;
  connect?: (uri: string) => Promise<unknown>;
  disconnect?: () => Promise<unknown>;
  promptInput?: () => Promise<AdminBootstrapInput>;
  store?: AdminBootstrapStore;
  logInfo?: (message: string) => void;
}) {
  const mongoUri = (options?.mongoUri ?? process.env.MONGODB_URI)?.trim();
  if (!mongoUri) {
    throw new Error("MONGODB_URI is required to run admin bootstrap.");
  }

  const connect =
    options?.connect ??
    ((uri: string) => mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 }));
  const disconnect = options?.disconnect ?? (() => mongoose.disconnect());
  const promptInput = options?.promptInput ?? promptBootstrapInput;
  const logInfo = options?.logInfo ?? ((message: string) => console.info(message));

  await connect(mongoUri);
  try {
    const input = await promptInput();
    const created = await bootstrapAdmin(input, options?.store);
    logInfo(`Admin account provisioned for ${created.email}.`);
    return created;
  } finally {
    await disconnect();
  }
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  pathToFileURL(process.argv[1]).href === import.meta.url;

if (isDirectExecution) {
  void runBootstrapCli().catch((error: unknown) => {
    const message =
      error instanceof Error ? error.message : "Admin bootstrap failed.";
    console.error(`Admin bootstrap failed: ${message}`);
    process.exitCode = 1;
  });
}
