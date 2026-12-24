import { createServer, type Server } from "node:http";
import mongoose from "mongoose";
import { createApp } from "./app.ts";

function getPort(value: string | undefined) {
  const port = value === undefined ? 4000 : Number(value);

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }

  return port;
}

async function listen(port: number) {
  const app = createApp({
    isDatabaseReady: () => mongoose.connection.readyState === 1,
    isDevelopment: process.env.NODE_ENV === "development",
  });
  const server = createServer(app);

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "0.0.0.0", () => {
      server.off("error", reject);
      resolve();
    });
  });

  return server;
}

async function closeServer(server: Server) {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
  await mongoose.disconnect();
}

async function start() {
  const mongoUri = process.env.MONGODB_URI?.trim();
  if (!mongoUri) {
    throw new Error("MONGODB_URI is required.");
  }

  const port = getPort(process.env.PORT);
  await mongoose.connect(mongoUri);
  const server = await listen(port);
  console.info(`Pillow API listening on port ${port}.`);

  let isClosing = false;
  async function shutdown(signal: NodeJS.Signals) {
    if (isClosing) return;
    isClosing = true;
    console.info(`Received ${signal}; shutting down.`);

    try {
      await closeServer(server);
    } catch (error) {
      console.error("API shutdown failed.", error);
      process.exitCode = 1;
    }
  }

  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
}

void start().catch((error: unknown) => {
  console.error("API startup failed.", error);
  process.exitCode = 1;
});
