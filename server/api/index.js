import mongoose from "mongoose";
import { createApp } from "../dist/server/src/app.js";

let connectionPromise = null;

async function ensureDatabaseConnected() {
  if (mongoose.connection.readyState === 1) return;

  const mongoUri = process.env.MONGODB_URI?.trim();
  if (!mongoUri) {
    throw new Error("MONGODB_URI environment variable is required.");
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(mongoUri).catch((error) => {
      connectionPromise = null;
      throw error;
    });
  }

  await connectionPromise;
}

const app = createApp({
  isDatabaseReady: () => mongoose.connection.readyState === 1,
});

export default async function handler(request, response) {
  await ensureDatabaseConnected();
  return app(request, response);
}
