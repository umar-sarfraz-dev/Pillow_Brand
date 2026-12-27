import mongoose, { Schema } from "mongoose";
import type { CategorySlug } from "../../../client/app/data/categories.ts";
import type {
  DimensionUnit,
  Product,
  ProductDetailsStatus,
  ProductMaterial,
  ProductStatus,
  ProductVariant,
} from "../../../client/app/types/product.ts";

const categorySlugs: Record<CategorySlug, true> = {
  bedsheets: true,
  pillows: true,
  "pillow-covers": true,
};

export function isProductCategorySlug(value: string): value is CategorySlug {
  return Object.hasOwn(categorySlugs, value);
}

const productStatuses: Record<ProductStatus, true> = {
  draft: true,
  active: true,
  archived: true,
};

const productDetailsStatuses: Record<ProductDetailsStatus, true> = {
  "coming-soon": true,
  complete: true,
};

const dimensionUnits: Record<DimensionUnit, true> = {
  mm: true,
  cm: true,
  m: true,
  in: true,
};

const moneySchema = new Schema(
  {
    amountMinor: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "Price amount must be an integer in the currency's minor unit.",
      },
    },
    currency: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: /^[A-Z]{3}$/,
    },
  },
  { _id: false, strict: "throw" },
);

function isValidSalePrice(
  this: { price?: Product["price"] },
  salePrice?: Product["salePrice"],
) {
  if (!salePrice) return true;

  const regularPrice = this.price;
  return (
    regularPrice !== undefined &&
    salePrice.amountMinor < regularPrice.amountMinor &&
    salePrice.currency === regularPrice.currency
  );
}

const productCategorySchema = new Schema(
  {
    slug: {
      type: String,
      required: true,
      enum: Object.keys(categorySlugs),
    },
  },
  { _id: false, strict: "throw" },
);

const productImageSchema = new Schema(
  {
    url: { type: String, required: true, trim: true },
    altText: { type: String, default: "" },
  },
  { _id: false, strict: "throw" },
);

const productVariantOptionSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
  },
  { _id: false, strict: "throw" },
);

const productVariantSchema = new Schema<ProductVariant>(
  {
    id: { type: String, required: true, trim: true },
    sku: { type: String, trim: true },
    options: {
      type: [productVariantOptionSchema],
      required: true,
      default: undefined,
    },
    price: { type: moneySchema },
    salePrice: {
      type: moneySchema,
      validate: {
        validator: isValidSalePrice,
        message:
          "Sale price must be lower than the regular price and use the same currency.",
      },
    },
    images: { type: [productImageSchema], default: undefined },
  },
  { _id: false, strict: "throw" },
);

const productMaterialSchema = new Schema<ProductMaterial>(
  {
    name: { type: String, required: true, trim: true },
    compositionPercent: { type: Number, min: 0, max: 100 },
  },
  { _id: false, strict: "throw" },
);

const productDimensionsSchema = new Schema(
  {
    unit: { type: String, required: true, enum: Object.keys(dimensionUnits) },
    length: { type: Number, min: 0 },
    width: { type: Number, min: 0 },
    height: { type: Number, min: 0 },
  },
  { _id: false, strict: "throw" },
);

const productSeoSchema = new Schema(
  {
    title: { type: String, trim: true },
    description: { type: String, trim: true },
  },
  { _id: false, strict: "throw" },
);

export const productSchema = new Schema<Product>(
  {
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    name: { type: String, required: true, trim: true },
    category: { type: productCategorySchema, required: true },
    description: { type: String, trim: true },
    images: { type: [productImageSchema], default: undefined },
    price: { type: moneySchema },
    salePrice: {
      type: moneySchema,
      validate: {
        validator: isValidSalePrice,
        message:
          "Sale price must be lower than the regular price and use the same currency.",
      },
    },
    variants: { type: [productVariantSchema], default: undefined },
    materials: { type: [productMaterialSchema], default: undefined },
    dimensions: { type: productDimensionsSchema, default: undefined },
    careInstructions: { type: [String], default: undefined },
    seo: { type: productSeoSchema, default: undefined },
    status: {
      type: String,
      required: true,
      enum: Object.keys(productStatuses),
    },
    detailsStatus: {
      type: String,
      enum: Object.keys(productDetailsStatuses),
      default: "complete",
    },
    stockQuantity: {
      type: Number,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: "Stock quantity must be a non-negative whole number.",
      },
    },
  },
  {
    timestamps: true,
    strict: "throw",
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform(_document, returnedObject) {
        returnedObject.id = returnedObject._id.toString();
        Reflect.deleteProperty(returnedObject, "_id");
        Reflect.deleteProperty(returnedObject, "createdAt");
        Reflect.deleteProperty(returnedObject, "updatedAt");
      },
    },
  },
);

productSchema.index({ slug: 1 }, { unique: true });
productSchema.index({ status: 1, "category.slug": 1, updatedAt: -1 });
productSchema.index({ status: 1, detailsStatus: 1, "price.amountMinor": 1 });

export const ProductModel = mongoose.model<Product>("Product", productSchema);
