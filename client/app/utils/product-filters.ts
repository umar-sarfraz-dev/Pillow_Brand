import { categories, type CategorySlug } from "../data/categories";
import { productFilterValues } from "../data/product-filter-options";
import type { ProductFilters } from "../types/product-filters";
import { emptyProductFilters } from "../types/product-filters";

const FILTER_QUERY_KEYS = [
  "category",
  "color",
  "size",
  "sleeperPosition",
  "loft",
  "material",
  "minPrice",
  "maxPrice",
  "currency",
] as const;

function getAllowedValues(
  values: readonly string[],
  entries: readonly string[],
) {
  return values.filter(
    (value, index) =>
      entries.includes(value) && values.indexOf(value) === index,
  );
}

function parsePriceMinor(value: string | null) {
  if (!value || !/^(?:0|[1-9]\d*)$/.test(value)) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

export function isPriceRangeWithinBounds(
  minPriceMinor: number | undefined,
  maxPriceMinor: number | undefined,
  availableMinPriceMinor: number,
  availableMaxPriceMinor: number,
) {
  if (
    (minPriceMinor !== undefined &&
      (minPriceMinor < availableMinPriceMinor ||
        minPriceMinor > availableMaxPriceMinor)) ||
    (maxPriceMinor !== undefined &&
      (maxPriceMinor < availableMinPriceMinor ||
        maxPriceMinor > availableMaxPriceMinor))
  ) {
    return false;
  }

  return (
    minPriceMinor === undefined ||
    maxPriceMinor === undefined ||
    minPriceMinor <= maxPriceMinor
  );
}

export function parseProductFilters(
  searchParams: URLSearchParams,
): ProductFilters {
  const categoriesFromUrl = getAllowedValues(
    searchParams.getAll("category"),
    categories.map(({ slug }) => slug),
  ) as CategorySlug[];
  const minPriceMinor = parsePriceMinor(searchParams.get("minPrice"));
  const maxPriceMinor = parsePriceMinor(searchParams.get("maxPrice"));
  const currency = searchParams.get("currency");
  const hasValidCurrency = currency !== null && /^[A-Z]{3}$/.test(currency);
  const hasValidRange =
    hasValidCurrency &&
    (minPriceMinor === undefined ||
      maxPriceMinor === undefined ||
      minPriceMinor <= maxPriceMinor);

  return {
    categories: categoriesFromUrl,
    colors: getAllowedValues(
      searchParams.getAll("color"),
      productFilterValues.color,
    ) as ProductFilters["colors"],
    sizes: getAllowedValues(
      searchParams.getAll("size"),
      productFilterValues.size,
    ) as ProductFilters["sizes"],
    sleeperPositions: getAllowedValues(
      searchParams.getAll("sleeperPosition"),
      productFilterValues.sleeperPosition,
    ) as ProductFilters["sleeperPositions"],
    lofts: getAllowedValues(
      searchParams.getAll("loft"),
      productFilterValues.loft,
    ) as ProductFilters["lofts"],
    materials: getAllowedValues(
      searchParams.getAll("material"),
      productFilterValues.material,
    ) as ProductFilters["materials"],
    ...(hasValidRange && minPriceMinor !== undefined
      ? { minPriceMinor }
      : {}),
    ...(hasValidRange && maxPriceMinor !== undefined
      ? { maxPriceMinor }
      : {}),
    ...(hasValidRange ? { currency } : {}),
  };
}

export function serializeProductFilters(
  currentParams: URLSearchParams,
  filters: ProductFilters,
): URLSearchParams {
  const nextParams = new URLSearchParams(currentParams);
  FILTER_QUERY_KEYS.forEach((key) => nextParams.delete(key));

  filters.categories.forEach((value) => nextParams.append("category", value));
  filters.colors.forEach((value) => nextParams.append("color", value));
  filters.sizes.forEach((value) => nextParams.append("size", value));
  filters.sleeperPositions.forEach((value) =>
    nextParams.append("sleeperPosition", value),
  );
  filters.lofts.forEach((value) => nextParams.append("loft", value));
  filters.materials.forEach((value) => nextParams.append("material", value));

  if (filters.currency && filters.minPriceMinor !== undefined) {
    nextParams.set("minPrice", String(filters.minPriceMinor));
  }
  if (filters.currency && filters.maxPriceMinor !== undefined) {
    nextParams.set("maxPrice", String(filters.maxPriceMinor));
  }
  if (
    filters.currency &&
    (filters.minPriceMinor !== undefined ||
      filters.maxPriceMinor !== undefined)
  ) {
    nextParams.set("currency", filters.currency);
  }

  return nextParams;
}

export function countActiveProductFilters(filters: ProductFilters) {
  return (
    filters.categories.length +
    filters.colors.length +
    filters.sizes.length +
    filters.sleeperPositions.length +
    filters.lofts.length +
    filters.materials.length +
    Number(filters.minPriceMinor !== undefined) +
    Number(filters.maxPriceMinor !== undefined)
  );
}

export function clearProductFilters(): ProductFilters {
  return {
    ...emptyProductFilters,
    categories: [],
    colors: [],
    sizes: [],
    sleeperPositions: [],
    lofts: [],
    materials: [],
  };
}
