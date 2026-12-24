import type { CategorySlug } from "../data/categories";
import type {
  ProductColor,
  ProductLoft,
  ProductMaterialFilter,
  ProductSize,
  SleeperPosition,
} from "../data/product-filter-options";

export interface ProductFilters {
  categories: CategorySlug[];
  colors: ProductColor[];
  sizes: ProductSize[];
  sleeperPositions: SleeperPosition[];
  lofts: ProductLoft[];
  materials: ProductMaterialFilter[];
  minPriceMinor?: number;
  maxPriceMinor?: number;
  currency?: string;
}

export interface ProductFilterFacetOption<Value extends string = string> {
  value: Value;
  count: number;
}

export interface ProductPriceFacet {
  currency: string;
  minPriceMinor: number;
  maxPriceMinor: number;
}

export interface ProductFilterFacets {
  categories: ProductFilterFacetOption[];
  colors: ProductFilterFacetOption[];
  sizes: ProductFilterFacetOption[];
  sleeperPositions: ProductFilterFacetOption[];
  lofts: ProductFilterFacetOption[];
  materials: ProductFilterFacetOption[];
  price: ProductPriceFacet | null;
}

export const emptyProductFilters: ProductFilters = {
  categories: [],
  colors: [],
  sizes: [],
  sleeperPositions: [],
  lofts: [],
  materials: [],
};

export const emptyProductFilterFacets: ProductFilterFacets = {
  categories: [],
  colors: [],
  sizes: [],
  sleeperPositions: [],
  lofts: [],
  materials: [],
  price: null,
};
