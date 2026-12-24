import { categories, type CategorySlug } from "../../../client/app/data/categories.ts";
import {
  productFilterValues,
  variantFilterOptionNames,
} from "../../../client/app/data/product-filter-options.ts";
import type {
  ProductColor,
  ProductLoft,
  ProductMaterialFilter,
  ProductSize,
  SleeperPosition,
} from "../../../client/app/data/product-filter-options.ts";
import type { ProductFilterFacets } from "../../../client/app/types/product-filters.ts";
import type { Product } from "../../../client/app/types/product.ts";
import { ProductModel } from "../models/product.ts";

export type ProductSortOption = "name-asc" | "name-desc";
export type ProductFacetGroup =
  | "category"
  | "color"
  | "size"
  | "sleeperPosition"
  | "loft"
  | "material"
  | "priceRange";

export interface ActiveProductFilterOptions {
  categories?: CategorySlug[];
  colors?: ProductColor[];
  sizes?: ProductSize[];
  sleeperPositions?: SleeperPosition[];
  lofts?: ProductLoft[];
  materials?: ProductMaterialFilter[];
  minPriceMinor?: number;
  maxPriceMinor?: number;
  currency?: string;
  q?: string;
}

export interface ActiveProductListOptions extends ActiveProductFilterOptions {
  skip: number;
  limit: number;
  sort?: ProductSortOption;
}

export interface ProductReadRepository {
  listActive(
    options: ActiveProductListOptions,
  ): Promise<{ products: Product[]; total: number }>;
  getFacets(options: ActiveProductFilterOptions): Promise<ProductFilterFacets>;
  findActiveBySlug(slug: string): Promise<Product | null>;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function exactMatchPatterns(values: readonly string[]) {
  return values.map(
    (value) => new RegExp(`^${escapeRegExp(value)}$`, "i"),
  );
}

const variantFacetGroups = [
  {
    key: "color",
    optionNames: variantFilterOptionNames.color,
    values: productFilterValues.color,
    output: "colors",
  },
  {
    key: "size",
    optionNames: variantFilterOptionNames.size,
    values: productFilterValues.size,
    output: "sizes",
  },
  {
    key: "sleeperPosition",
    optionNames: variantFilterOptionNames.sleeperPosition,
    values: productFilterValues.sleeperPosition,
    output: "sleeperPositions",
  },
  {
    key: "loft",
    optionNames: variantFilterOptionNames.loft,
    values: productFilterValues.loft,
    output: "lofts",
  },
] as const;

export function buildActiveProductMongoFilter(
  options: ActiveProductFilterOptions,
  excludeFacet?: ProductFacetGroup,
) {
  const filter: Record<string, unknown> = { status: "active" };
  const searchRegex = options.q
    ? new RegExp(escapeRegExp(options.q), "i")
    : undefined;

  if (searchRegex) {
    filter.$or = [
      { name: searchRegex },
      { description: searchRegex },
    ];
  }

  if (excludeFacet !== "category" && options.categories?.length) {
    filter["category.slug"] = { $in: options.categories };
  }

  if (excludeFacet !== "material" && options.materials?.length) {
    filter["materials.name"] = {
      $in: exactMatchPatterns(options.materials),
    };
  }

  const selectedVariantConditions: Record<string, unknown>[] = [];
  for (const group of variantFacetGroups) {
    if (group.key === excludeFacet) continue;

    const selectedValues =
      group.key === "color"
        ? options.colors
        : group.key === "size"
          ? options.sizes
          : group.key === "sleeperPosition"
            ? options.sleeperPositions
            : options.lofts;

    if (selectedValues?.length) {
      selectedVariantConditions.push({
        options: {
          $elemMatch: {
            name: { $in: exactMatchPatterns(group.optionNames) },
            value: { $in: exactMatchPatterns(selectedValues) },
          },
        },
      });
    }
  }

  if (selectedVariantConditions.length) {
    filter.variants = { $elemMatch: { $and: selectedVariantConditions } };
  }

  const priceConditions: Record<string, unknown>[] = [];
  const effectivePrice = {
    $ifNull: ["$salePrice.amountMinor", "$price.amountMinor"],
  };
  const effectiveCurrency = {
    $ifNull: ["$salePrice.currency", "$price.currency"],
  };

  if (options.currency && excludeFacet !== "priceRange") {
    priceConditions.push({ $eq: [effectiveCurrency, options.currency] });
  }
  if (options.minPriceMinor !== undefined && excludeFacet !== "priceRange") {
    priceConditions.push({ $gte: [effectivePrice, options.minPriceMinor] });
  }
  if (options.maxPriceMinor !== undefined && excludeFacet !== "priceRange") {
    priceConditions.push({ $lte: [effectivePrice, options.maxPriceMinor] });
  }

  if (excludeFacet === "priceRange" && options.currency) {
    priceConditions.push({ $eq: [effectiveCurrency, options.currency] });
  }

  if (priceConditions.length) {
    filter.$expr = { $and: priceConditions };
  }

  return filter;
}

function buildVariantFacetPipeline(
  group: (typeof variantFacetGroups)[number],
  options: ActiveProductFilterOptions,
) {
  return [
    { $match: buildActiveProductMongoFilter(options, group.key) },
    { $unwind: "$variants" },
    { $unwind: "$variants.options" },
    {
      $match: {
        "variants.options.name": {
          $in: exactMatchPatterns(group.optionNames),
        },
        "variants.options.value": {
          $in: exactMatchPatterns(group.values),
        },
      },
    },
    {
      $group: {
        _id: { $toLower: "$variants.options.value" },
        productIds: { $addToSet: "$_id" },
      },
    },
    {
      $project: {
        value: "$_id",
        count: { $size: "$productIds" },
      },
    },
  ];
}

function countForValue(
  rows: Array<{ value?: string; count?: number }>,
  value: string,
) {
  const match = rows.find(
    (row) => row.value?.toLocaleLowerCase("en") === value.toLocaleLowerCase("en"),
  );
  return match?.count ?? 0;
}

export const productReadRepository: ProductReadRepository = {
  async listActive({ skip, limit, categories: selectedCategories, colors, sizes, sleeperPositions, lofts, materials, minPriceMinor, maxPriceMinor, currency, q, sort }) {
    const sortOrder: Record<string, 1 | -1> =
      sort === "name-asc"
        ? { name: 1, slug: 1 }
        : sort === "name-desc"
          ? { name: -1, slug: 1 }
          : { slug: 1 };
    const options: ActiveProductFilterOptions = {
      categories: selectedCategories,
      colors,
      sizes,
      sleeperPositions,
      lofts,
      materials,
      minPriceMinor,
      maxPriceMinor,
      currency,
      q,
    };
    const filter = buildActiveProductMongoFilter(options);
    const [products, total] = await Promise.all([
      ProductModel.find(filter).sort(sortOrder).skip(skip).limit(limit).exec(),
      ProductModel.countDocuments(filter).exec(),
    ]);

    return { products, total };
  },

  async getFacets(options) {
    const [categoryRows, materialRows, priceRows, ...variantRows] =
      await Promise.all([
        ProductModel.aggregate([
          { $match: buildActiveProductMongoFilter(options, "category") },
          { $group: { _id: "$category.slug", count: { $sum: 1 } } },
          { $project: { value: "$_id", count: 1 } },
        ]).exec(),
        ProductModel.aggregate([
          { $match: buildActiveProductMongoFilter(options, "material") },
          { $unwind: "$materials" },
          {
            $match: {
              "materials.name": {
                $in: exactMatchPatterns(productFilterValues.material),
              },
            },
          },
          {
            $group: {
              _id: { $toLower: "$materials.name" },
              productIds: { $addToSet: "$_id" },
            },
          },
          {
            $project: {
              value: "$_id",
              count: { $size: "$productIds" },
            },
          },
        ]).exec(),
        ProductModel.aggregate([
          { $match: buildActiveProductMongoFilter(options, "priceRange") },
          {
            $addFields: {
              facetPriceMinor: {
                $ifNull: ["$salePrice.amountMinor", "$price.amountMinor"],
              },
              facetCurrency: {
                $ifNull: ["$salePrice.currency", "$price.currency"],
              },
            },
          },
          {
            $match: {
              facetPriceMinor: { $type: "number" },
              facetCurrency: { $type: "string" },
            },
          },
          {
            $group: {
              _id: null,
              currencies: { $addToSet: "$facetCurrency" },
              minPriceMinor: { $min: "$facetPriceMinor" },
              maxPriceMinor: { $max: "$facetPriceMinor" },
            },
          },
        ]).exec(),
        ...variantFacetGroups.map((group) =>
          ProductModel.aggregate(
            buildVariantFacetPipeline(group, options),
          ).exec(),
        ),
      ]);

    const getRows = (rows: Array<{ value?: string; count?: number }>) =>
      rows.map((row) => ({
        value: row.value ?? "",
        count: row.count ?? 0,
      }));
    const categoryCounts = getRows(categoryRows);
    const materialCounts = getRows(materialRows);
    const variantCounts = variantRows.map(getRows);
    const currencyValues =
      (priceRows[0] as { currencies?: string[] } | undefined)?.currencies ?? [];
    const priceRow = priceRows[0] as
      | {
          minPriceMinor?: number;
          maxPriceMinor?: number;
        }
      | undefined;
    const price =
      currencyValues.length === 1 &&
      priceRow?.minPriceMinor !== undefined &&
      priceRow.maxPriceMinor !== undefined
        ? {
            currency: currencyValues[0]!,
            minPriceMinor: priceRow.minPriceMinor,
            maxPriceMinor: priceRow.maxPriceMinor,
          }
        : null;

    const facets: ProductFilterFacets = {
      categories: categories.map((category) => ({
        value: category.slug,
        count: countForValue(categoryCounts, category.slug),
      })),
      colors: productFilterValues.color.map((value) => ({
        value,
        count: countForValue(variantCounts[0] ?? [], value),
      })),
      sizes: productFilterValues.size.map((value) => ({
        value,
        count: countForValue(variantCounts[1] ?? [], value),
      })),
      sleeperPositions: productFilterValues.sleeperPosition.map((value) => ({
        value,
        count: countForValue(variantCounts[2] ?? [], value),
      })),
      lofts: productFilterValues.loft.map((value) => ({
        value,
        count: countForValue(variantCounts[3] ?? [], value),
      })),
      materials: productFilterValues.material.map((value) => ({
        value,
        count: countForValue(materialCounts, value),
      })),
      price,
    };

    return facets;
  },

  findActiveBySlug(slug) {
    return ProductModel.findOne({ slug, status: "active" }).exec();
  },
};
