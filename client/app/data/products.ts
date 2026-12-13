import type { CategorySlug } from "./categories";
import type { Product } from "../types/product";

export const products: readonly Product[] = [];

export function getActiveProducts(
  productCollection: readonly Product[] = products,
): Product[] {
  return productCollection.filter((product) => product.status === "active");
}

export function getActiveProductsByCategory(
  categorySlug: CategorySlug,
  productCollection: readonly Product[] = products,
): Product[] {
  return getActiveProducts(productCollection).filter(
    (product) => product.category.slug === categorySlug,
  );
}

export function getActiveProductBySlug(
  slug: string,
  productCollection: readonly Product[] = products,
): Product | undefined {
  return getActiveProducts(productCollection).find(
    (product) => product.slug === slug,
  );
}
