import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { CategoryModel } from "../models/category.ts";
import { ProductModel } from "../models/product.ts";

interface SeedFile {
  categories: Array<{
    slug: string;
    name: string;
    image?: string;
    imageAlt?: string;
    visible?: boolean;
    sortOrder?: number;
  }>;
  products: Array<{
    slug: string;
    name: string;
    category: { slug: string };
    images?: Array<{ url: string; altText: string }>;
    price?: { amountMinor: number; currency: string };
    status: string;
    detailsStatus: string;
  }>;
}

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const defaultSeedPath = path.resolve(currentDir, "../../seed/products.json");

export async function runSeedFromJson(seedPath = defaultSeedPath) {
  const mongoUri = process.env.MONGODB_URI?.trim();
  if (!mongoUri) {
    throw new Error("MONGODB_URI is required to run seed-from-json.");
  }

  const raw = await readFile(seedPath, "utf8");
  const data = JSON.parse(raw) as SeedFile;

  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
  try {
    let categoriesInserted = 0;
    for (const cat of data.categories) {
      const res = await CategoryModel.updateOne(
        { slug: cat.slug },
        { $setOnInsert: cat },
        { upsert: true },
      ).exec();
      if (res.upsertedCount > 0) categoriesInserted += 1;
    }

    let productsInserted = 0;
    for (const product of data.products) {
      const res = await ProductModel.updateOne(
        { slug: product.slug },
        { $setOnInsert: product },
        { upsert: true },
      ).exec();
      if (res.upsertedCount > 0) productsInserted += 1;
    }

    console.info(
      `Seed complete: ${categoriesInserted} categories inserted, ${productsInserted} products inserted (existing records preserved).`,
    );
  } finally {
    await mongoose.disconnect();
  }
}

if (
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  void runSeedFromJson().catch((error: unknown) => {
    const name = error instanceof Error ? error.name : "UnknownError";
    console.error(`Seed from JSON failed (${name}).`);
    process.exitCode = 1;
  });
}
