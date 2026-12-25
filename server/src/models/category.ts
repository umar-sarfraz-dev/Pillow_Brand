import mongoose, { Schema, type InferSchemaType } from "mongoose";

const CATEGORY_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: CATEGORY_SLUG_PATTERN,
    },
    description: { type: String, trim: true, maxlength: 500, default: undefined },
    image: { type: String, trim: true, maxlength: 500, default: undefined },
    imageAlt: { type: String, trim: true, maxlength: 200, default: undefined },
    visible: { type: Boolean, required: true, default: true },
    sortOrder: {
      type: Number,
      required: true,
      default: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: "Sort order must be an integer.",
      },
    },
  },
  {
    timestamps: true,
    strict: "throw",
  },
);

categorySchema.index({ slug: 1 }, { unique: true });

export type CategoryDocument = InferSchemaType<typeof categorySchema>;

export const CategoryModel =
  (mongoose.models.Category as mongoose.Model<CategoryDocument> | undefined) ??
  mongoose.model<CategoryDocument>("Category", categorySchema);
