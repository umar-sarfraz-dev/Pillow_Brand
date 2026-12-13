import type { CategorySlug } from "../../../client/app/data/categories.ts";
import type { Product } from "../../../client/app/types/product.ts";
import { ProductModel } from "../models/product.ts";

export interface ActiveProductListOptions {
  skip: number;
  limit: number;
  category?: CategorySlug;
}

export interface ProductReadRepository {
  listActive(
    options: ActiveProductListOptions,
  ): Promise<{ products: Product[]; total: number }>;
  findActiveBySlug(slug: string): Promise<Product | null>;
}

export const productReadRepository: ProductReadRepository = {
  async listActive({ skip, limit, category }) {
    const filter = {
      status: "active" as const,
      ...(category ? { "category.slug": category } : {}),
    };

    const [products, total] = await Promise.all([
      ProductModel.find(filter).sort({ slug: 1 }).skip(skip).limit(limit).exec(),
      ProductModel.countDocuments(filter).exec(),
    ]);

    return { products, total };
  },

  findActiveBySlug(slug) {
    return ProductModel.findOne({ slug, status: "active" }).exec();
  },
};
