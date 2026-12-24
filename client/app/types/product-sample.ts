export interface ProductSample {
  id: string;
  slug: string;
  source: "sample";
  name: string;
  category: string;
  image: string;
  altText: string;
  detailsStatus: "coming-soon";
  purchasable: false;
}

export type ProductSampleSeed = Pick<
  ProductSample,
  "slug" | "name" | "category" | "image" | "altText"
>;
