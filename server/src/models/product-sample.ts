import mongoose, { Schema } from "mongoose";
import type { ProductSample } from "../../../client/app/types/product-sample.ts";

export type ProductSampleRecord = Omit<ProductSample, "id">;

const productSampleSchema = new Schema<ProductSampleRecord>(
  {
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    source: { type: String, required: true, enum: ["sample"] },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    image: { type: String, required: true, match: /^\/images\// },
    altText: { type: String, required: true, trim: true },
    detailsStatus: {
      type: String,
      required: true,
      enum: ["coming-soon"],
    },
    purchasable: {
      type: Boolean,
      required: true,
      default: false,
      validate: {
        validator: (value: boolean) => value === false,
        message: "Image sample records cannot be purchasable.",
      },
    },
  },
  {
    collection: "product_samples",
    timestamps: true,
    strict: "throw",
  },
);

productSampleSchema.index({ slug: 1 }, { unique: true });
productSampleSchema.index({ image: 1 }, { unique: true });

export const ProductSampleModel = mongoose.model<ProductSampleRecord>(
  "ProductSample",
  productSampleSchema,
);
