import type { CategorySlug } from "../data/categories";
import type { Product } from "../types/product";
import { normalizeSearchText } from "./search-query";

export type ProductCatalogSortId = "name-asc" | "name-desc";

function compareProductNames(left: Product, right: Product): number {
  const leftName = left.name.toLowerCase();
  const rightName = right.name.toLowerCase();

  if (leftName < rightName) {
    return -1;
  }

  if (leftName > rightName) {
    return 1;
  }

  return 0;
}

export function queryProductCatalog(
  productCollection: readonly Product[],
  searchText: string,
  categorySlug?: CategorySlug,
  sortId?: string,
): Product[] {
  const normalizedSearch = normalizeSearchText(searchText)?.toLowerCase();
  const results = productCollection.filter((product) => {
    if (product.status !== "active") {
      return false;
    }

    if (
      categorySlug !== undefined &&
      product.category.slug !== categorySlug
    ) {
      return false;
    }

    return (
      normalizedSearch === undefined ||
      product.name.toLowerCase().includes(normalizedSearch) ||
      (product.description?.toLowerCase().includes(normalizedSearch) ?? false)
    );
  });

  if (sortId === "name-asc") {
    return results.sort(compareProductNames);
  }

  if (sortId === "name-desc") {
    return results.sort((left, right) =>
      compareProductNames(right, left),
    );
  }

  return results;
}
