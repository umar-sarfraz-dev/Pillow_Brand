export type CategorySlug = "bedsheets" | "pillows" | "pillow-covers";

export interface Category {
  slug: CategorySlug;
  name: string;
  image: string;
  imageAlt: string;
}

export const categories: readonly Category[] = [
  {
    slug: "bedsheets",
    name: "Bedsheets",
    image: "/images/optimized/bedsheets-lifestyle.webp",
    imageAlt: "Neutral bedsheets arranged across a bed.",
  },
  {
    slug: "pillows",
    name: "Pillows",
    image: "/images/optimized/pillows-lifestyle.webp",
    imageAlt: "Neutral pillows arranged on a bed.",
  },
  {
    slug: "pillow-covers",
    name: "Pillow Covers",
    image: "/images/optimized/pillow-covers-lifestyle.webp",
    imageAlt: "A collection of neutral pillow covers arranged on a bed.",
  },
];

export function getCategoryBySlug(slug: string | undefined) {
  return categories.find((category) => category.slug === slug);
}
