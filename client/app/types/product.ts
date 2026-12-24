import type { CategorySlug } from "../data/categories";

export type ProductStatus = "draft" | "active" | "archived";
export type ProductDetailsStatus = "coming-soon" | "complete";

export interface ProductCategoryReference {
  slug: CategorySlug;
}

export interface ProductImage {
  url: string;
  /** Empty alt text is valid for decorative or redundant images. */
  altText: string;
}

export interface Money {
  /** Integer in the currency's minor unit; do not store formatted display text. */
  amountMinor: number;
  /** ISO 4217 currency code. */
  currency: string;
}

export interface ProductVariantOption {
  /** Examples include size or colour; available options depend on the product. */
  name: string;
  value: string;
}

export interface ProductVariant {
  id: string;
  sku?: string;
  options: readonly ProductVariantOption[];
  /** Variant prices override product prices when provided. */
  price?: Money;
  salePrice?: Money;
  images?: readonly ProductImage[];
}

export interface ProductMaterial {
  name: string;
  compositionPercent?: number;
}

export type DimensionUnit = "mm" | "cm" | "m" | "in";

export interface ProductDimensions {
  unit: DimensionUnit;
  length?: number;
  width?: number;
  height?: number;
}

export interface ProductSeoMetadata {
  title?: string;
  description?: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: ProductCategoryReference;
  description?: string;
  images?: readonly ProductImage[];
  price?: Money;
  salePrice?: Money;
  variants?: readonly ProductVariant[];
  materials?: readonly ProductMaterial[];
  dimensions?: ProductDimensions;
  careInstructions?: readonly string[];
  seo?: ProductSeoMetadata;
  status: ProductStatus;
  detailsStatus?: ProductDetailsStatus;
  stockQuantity?: number;
}
