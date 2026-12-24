import type { ProductSample } from "../../../client/app/types/product-sample.ts";
import { ProductSampleModel } from "../models/product-sample.ts";

export interface ProductSampleReadRepository {
  list(): Promise<ProductSample[]>;
}

export const productSampleReadRepository: ProductSampleReadRepository = {
  async list() {
    const records = await ProductSampleModel.find({ source: "sample" })
      .sort({ slug: 1 })
      .exec();

    return records.map((record) => ({
      id: record.id,
      slug: record.slug,
      source: record.source,
      name: record.name,
      category: record.category,
      image: record.image,
      altText: record.altText,
      detailsStatus: record.detailsStatus,
      purchasable: record.purchasable,
    }));
  },
};
