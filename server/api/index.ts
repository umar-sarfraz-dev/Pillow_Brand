import type { IncomingMessage, ServerResponse } from "node:http";
import mongoose from "mongoose";
import { createApp } from "../src/app.ts";

let connectionPromise: Promise<typeof mongoose> | null = null;

async function ensureDatabaseConnected() {
  if (mongoose.connection.readyState === 1) return;

  const mongoUri = process.env.MONGODB_URI?.trim();
  if (!mongoUri) {
    throw new Error("MONGODB_URI environment variable is required.");
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(mongoUri).catch((error: unknown) => {
      connectionPromise = null;
      throw error;
    });
  }

  await connectionPromise;
}

const app = createApp({
  isDatabaseReady: () => mongoose.connection.readyState === 1,
});

export default async function handler(
  request: IncomingMessage,
  response: ServerResponse,
) {
  await ensureDatabaseConnected();
  return app(request, response);
}
