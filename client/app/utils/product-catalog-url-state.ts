import type { CategorySlug } from "../data/categories";
import type { Product } from "../types/product";
import {
  queryProductCatalog,
  type ProductCatalogSortId,
} from "./product-catalog";
import {
  parseSearchQuery,
  serializeSearchQuery,
  type SearchQueryState,
} from "./search-query";

const productCatalogSortIds: readonly ProductCatalogSortId[] = [
  "name-asc",
  "name-desc",
];

export type ProductCatalogSearchQuery =
  SearchQueryState<ProductCatalogSortId>;

export function parseProductCatalogSearchQuery(
  searchParams: URLSearchParams,
): ProductCatalogSearchQuery {
  return parseSearchQuery(searchParams, productCatalogSortIds);
}

export function serializeProductCatalogSearchQuery(
  currentParams: URLSearchParams,
  state: SearchQueryState<string>,
): URLSearchParams {
  return serializeSearchQuery(currentParams, state, productCatalogSortIds);
}

export function queryProductCatalogFromSearchParams(
  productCollection: readonly Product[],
  searchParams: URLSearchParams,
  categorySlug?: CategorySlug,
): Product[] {
  const { q, sort } = parseProductCatalogSearchQuery(searchParams);

  return queryProductCatalog(productCollection, q ?? "", categorySlug, sort);
}
