import { pathToFileURL } from "node:url";
import mongoose from "mongoose";
import { ProductModel } from "../models/product.ts";
import type { ProductCreateInput } from "../repositories/product-admin.ts";
import { isLocalPillowMongoUri } from "./local-pillow-mongo.ts";

export const catalogueProductSeeds = [
  {
    slug: "bedsheet-product-shot",
    name: "Bedsheet",
    category: { slug: "bedsheets" },
    images: [
      {
        url: "/images/optimized/bedsheet-product-shot.webp",
        altText: "Folded bedsheet against a neutral background.",
      },
    ],
    status: "active",
    detailsStatus: "coming-soon",
  },
  {
    slug: "pillow-cover-product-shot",
    name: "Pillow Cover",
    category: { slug: "pillow-covers" },
    images: [
      {
        url: "/images/optimized/pillow-cover-product-shot.webp",
        altText: "Pillow cover displayed against a neutral background.",
      },
    ],
    status: "active",
    detailsStatus: "coming-soon",
  },
  {
    slug: "pillow-product-shot",
    name: "Pillow",
    category: { slug: "pillows" },
    images: [
      {
        url: "/images/optimized/pillow-product-shot.webp",
        altText: "Pillow displayed against a neutral background.",
      },
    ],
    status: "active",
    detailsStatus: "coming-soon",
  },
  {
    slug: "stacked-white-pillows",
    name: "Stacked White Pillows",
    category: { slug: "pillows" },
    images: [
      {
        url: "/images/stacked-white-pillows.jpg",
        altText: "Stack of white pillows.",
      },
    ],
    status: "active",
    detailsStatus: "coming-soon",
  },
  {
    slug: "white-pillow-yellow-backdrop",
    name: "White Pillow",
    category: { slug: "pillows" },
    images: [
      {
        url: "/images/white-pillow-yellow-backdrop.jpg",
        altText: "White pillow photographed against a yellow backdrop.",
      },
    ],
    status: "active",
    detailsStatus: "coming-soon",
  },
] satisfies readonly ProductCreateInput[];

interface ExistingSeedProduct {
  slug: string;
  images?: readonly { url: string }[];
}

function getImageIdentityUrls(product: ProductCreateInput) {
  const imageUrl = product.images?.[0]?.url;
  if (!imageUrl) {
    throw new Error(`Catalogue seed ${product.slug} requires a product image.`);
  }

  const optimizedImage = /^\/images\/optimized\/(.+)\.webp$/i.exec(imageUrl);
  return optimizedImage
    ? [imageUrl, `/images/${optimizedImage[1]}.jpeg`]
    : [imageUrl];
}

export interface CatalogueProductSeedRepository {
  findExisting(
    slugs: readonly string[],
    imageUrls: readonly string[],
  ): Promise<ExistingSeedProduct[]>;
  insertMissing(products: readonly ProductCreateInput[]): Promise<number>;
  countProducts(): Promise<number>;
}

const mongoRepository: CatalogueProductSeedRepository = {
  async findExisting(slugs, imageUrls) {
    return ProductModel.find({
      $or: [{ slug: { $in: slugs } }, { "images.url": { $in: imageUrls } }],
    })
      .select("slug images.url")
      .lean()
      .exec();
  },
  async insertMissing(products) {
    if (products.length === 0) return 0;
    const result = await ProductModel.bulkWrite(
      products.map((product) => ({
        updateOne: {
          filter: { slug: product.slug },
          update: { $setOnInsert: product },
          upsert: true,
        },
      })),
      { ordered: true },
    );
    return result.upsertedCount;
  },
  countProducts() {
    return ProductModel.countDocuments().exec();
  },
};

export async function seedCatalogueProducts(
  repository: CatalogueProductSeedRepository = mongoRepository,
) {
  const imageUrls = catalogueProductSeeds.flatMap(getImageIdentityUrls);
  const existing = await repository.findExisting(
    catalogueProductSeeds.map(({ slug }) => slug),
    imageUrls,
  );
  const productsToInsert: ProductCreateInput[] = [];
  let alreadyPresent = 0;
  let skippedConflicts = 0;

  for (const product of catalogueProductSeeds) {
    const imageUrls = new Set(getImageIdentityUrls(product));
    const slugMatches = existing.filter(
      (record) => record.slug === product.slug,
    );
    const imageMatches = existing.filter((record) =>
      record.images?.some((image) => imageUrls.has(image.url)),
    );
    const matches = [...new Set([...slugMatches, ...imageMatches])];

    if (matches.length === 0) {
      productsToInsert.push(product);
    } else if (
      matches.length === 1 &&
      slugMatches[0] === matches[0] &&
      imageMatches[0] === matches[0]
    ) {
      alreadyPresent += 1;
    } else {
      skippedConflicts += 1;
    }
  }

  const inserted = await repository.insertMissing(productsToInsert);
  return {
    inserted,
    alreadyPresent,
    skippedConflicts,
    totalProducts: await repository.countProducts(),
  };
}

export async function runCatalogueProductSeedCli(options?: {
  mongoUri?: string;
  connect?: (uri: string) => Promise<unknown>;
  disconnect?: () => Promise<unknown>;
  seed?: () => ReturnType<typeof seedCatalogueProducts>;
  logInfo?: (message: string) => void;
}) {
  const mongoUri = (options?.mongoUri ?? process.env.MONGODB_URI)?.trim();
  if (!mongoUri) {
    throw new Error("MONGODB_URI is required to seed catalogue products.");
  }
  if (!isLocalPillowMongoUri(mongoUri)) {
    throw new Error(
      "Refusing to seed catalogue products outside mongodb://127.0.0.1:27017/pillow.",
    );
  }

  const connect =
    options?.connect ??
    ((uri: string) =>
      mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 }));
  const disconnect = options?.disconnect ?? (() => mongoose.disconnect());
  const seed = options?.seed ?? seedCatalogueProducts;
  const logInfo =
    options?.logInfo ?? ((message: string) => console.info(message));

  await connect(mongoUri);
  try {
    await ProductModel.init();
    const result = await seed();
    logInfo(
      `Catalogue products: ${result.inserted} inserted, ${result.alreadyPresent} already present, ${result.skippedConflicts} conflicts skipped. MongoDB product count: ${result.totalProducts}.`,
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
  void runCatalogueProductSeedCli().catch((error: unknown) => {
    const errorName = error instanceof Error ? error.name : "UnknownError";
    console.error(`Catalogue product seed failed (${errorName}).`);
    process.exitCode = 1;
  });
}
