import { pathToFileURL } from "node:url";
import mongoose from "mongoose";
import { productSampleSeeds } from "../../../client/app/data/product-sample-seeds.ts";
import { isLocalPillowMongoUri } from "./local-pillow-mongo.ts";
import {
  ProductSampleModel,
  type ProductSampleRecord,
} from "../models/product-sample.ts";

export async function seedProductSamples() {
  const slugs = productSampleSeeds.map(({ slug }) => slug);
  const images = productSampleSeeds.map(({ image }) => image);
  const sampleBySlug = new Map(
    productSampleSeeds.map((sample) => [sample.slug, sample]),
  );
  const sampleByImage = new Map(
    productSampleSeeds.map((sample) => [sample.image, sample]),
  );
  const existing = await ProductSampleModel.find({
    $or: [{ slug: { $in: slugs } }, { image: { $in: images } }],
  })
    .select("slug image source")
    .lean()
    .exec();
  const conflicts = existing.filter((record) => {
    const matchingSlug = sampleBySlug.get(record.slug);
    const matchingImage = sampleByImage.get(record.image);
    return (
      record.source !== "sample" ||
      matchingSlug?.image !== record.image ||
      matchingImage?.slug !== record.slug
    );
  });

  if (conflicts.length > 0) {
    throw new Error(
      "Image sample seed conflicts with existing non-sample records; no records were changed.",
    );
  }

  const operations = productSampleSeeds.map((sample) => ({
    updateOne: {
      filter: {
        slug: sample.slug,
        image: sample.image,
        source: "sample" as const,
      },
      update: {
        $setOnInsert: {
          ...sample,
          source: "sample",
          detailsStatus: "coming-soon",
          purchasable: false,
        } satisfies ProductSampleRecord,
      },
      upsert: true,
    },
  }));
  const result = await ProductSampleModel.bulkWrite(operations, {
    ordered: true,
  });

  return {
    inserted: result.upsertedCount,
    alreadyPresent: result.matchedCount,
  };
}

export async function runProductSampleSeedCli(options?: {
  mongoUri?: string;
  connect?: (uri: string) => Promise<unknown>;
  disconnect?: () => Promise<unknown>;
  logInfo?: (message: string) => void;
}) {
  const mongoUri = (options?.mongoUri ?? process.env.MONGODB_URI)?.trim();
  if (!mongoUri) {
    throw new Error("MONGODB_URI is required to seed image samples.");
  }
  if (!isLocalPillowMongoUri(mongoUri)) {
    throw new Error(
      "Refusing to seed image samples outside mongodb://127.0.0.1:27017/pillow.",
    );
  }

  const connect =
    options?.connect ??
    ((uri: string) =>
      mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 }));
  const disconnect = options?.disconnect ?? (() => mongoose.disconnect());
  const logInfo =
    options?.logInfo ?? ((message: string) => console.info(message));

  await connect(mongoUri);
  try {
    await ProductSampleModel.init();
    const result = await seedProductSamples();
    logInfo(
      `Image samples: ${result.inserted} inserted, ${result.alreadyPresent} already present.`,
    );
    return result;
  } finally {
    await disconnect();
  }
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  pathToFileURL(process.argv[1]).href === import.meta.url;

if (isDirectExecution) {
  void runProductSampleSeedCli().catch((error: unknown) => {
    const errorName = error instanceof Error ? error.name : "UnknownError";
    console.error(`Image sample seed failed (${errorName}).`);
    process.exitCode = 1;
  });
}
