import type { CategorySlug } from "./categories";

export const productFilterValues = {
  color: ["Cotton Cream", "Cashmere", "Almond", "Champagne", "Espresso"],
  size: ["Standard", "Queen", "King", "Euro", "Lumbar"],
  sleeperPosition: ["Side", "Back", "Stomach", "Combination"],
  loft: ["Soft", "Medium", "Firm", "Adjustable"],
  material: [
    "Organic Cotton-Linen",
    "Washed Linen",
    "Percale",
    "Sateen",
  ],
} as const;

export type ProductColor = (typeof productFilterValues.color)[number];
export type ProductSize = (typeof productFilterValues.size)[number];
export type SleeperPosition =
  (typeof productFilterValues.sleeperPosition)[number];
export type ProductLoft = (typeof productFilterValues.loft)[number];
export type ProductMaterialFilter =
  (typeof productFilterValues.material)[number];

export type ProductFilterValue =
  | CategorySlug
  | ProductColor
  | ProductSize
  | SleeperPosition
  | ProductLoft
  | ProductMaterialFilter;

export const variantFilterOptionNames = {
  color: ["color", "colour", "colorway"],
  size: ["size"],
  sleeperPosition: ["sleeper position", "sleep position"],
  loft: ["loft", "firmness"],
} as const;
