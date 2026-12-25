import { isValidObjectId } from "mongoose";
import {
  categories as defaultCategories,
  type CategorySlug,
} from "../../../client/app/data/categories.ts";
import { CategoryModel } from "../models/category.ts";
import { ProductModel } from "../models/product.ts";

export interface AdminCategoryRecord {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  imageAlt?: string;
  visible: boolean;
  sortOrder: number;
  productCount: number;
  updatedAt: string;
}

export interface UpsertCategoryInput {
  name: string;
  slug: string;
  description?: string;
  image?: string;
  imageAlt?: string;
  visible: boolean;
  sortOrder: number;
}

export type CategoryMutationResult =
  | { ok: true; category: AdminCategoryRecord }
  | { ok: false; status: number; code: string; message: string };

export type DeleteCategoryResult =
  | { ok: true }
  | { ok: false; status: number; code: string; message: string };

export interface CategoryAdminRepository {
  listAll(): Promise<AdminCategoryRecord[]>;
  create(input: UpsertCategoryInput): Promise<CategoryMutationResult>;
  updateById(
    id: string,
    input: UpsertCategoryInput,
  ): Promise<CategoryMutationResult>;
  deleteById(id: string): Promise<DeleteCategoryResult>;
}

function isValidId(id: string) {
  return isValidObjectId(id) && /^[a-f0-9]{24}$/i.test(id);
}

async function ensureDefaultCategoriesSeeded() {
  const existingCount = await CategoryModel.countDocuments().exec();
  if (existingCount > 0) return;

  for (let index = 0; index < defaultCategories.length; index += 1) {
    const cat = defaultCategories[index];
    await CategoryModel.updateOne(
      { slug: cat.slug },
      {
        $setOnInsert: {
          name: cat.name,
          slug: cat.slug,
          image: cat.image,
          imageAlt: cat.imageAlt,
          visible: true,
          sortOrder: index + 1,
        },
      },
      { upsert: true },
    ).exec();
  }
}

function toRecord(
  doc: {
    _id: unknown;
    name: string;
    slug: string;
    description?: string | null;
    image?: string | null;
    imageAlt?: string | null;
    visible: boolean;
    sortOrder: number;
    updatedAt?: Date;
  },
  productCount: number,
): AdminCategoryRecord {
  return {
    id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    ...(doc.description ? { description: doc.description } : {}),
    ...(doc.image ? { image: doc.image } : {}),
    ...(doc.imageAlt ? { imageAlt: doc.imageAlt } : {}),
    visible: doc.visible,
    sortOrder: doc.sortOrder,
    productCount,
    updatedAt: (doc.updatedAt ?? new Date()).toISOString(),
  };
}

export const categoryAdminRepository: CategoryAdminRepository = {
  async listAll() {
    await ensureDefaultCategoriesSeeded();

    const [docs, counts] = await Promise.all([
      CategoryModel.find({}).sort({ sortOrder: 1, name: 1 }).exec(),
      ProductModel.aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$category.slug", count: { $sum: 1 } } },
      ]).exec(),
    ]);

    const countBySlug = new Map(counts.map((c) => [c._id, c.count]));
    return docs.map((doc) => toRecord(doc, countBySlug.get(doc.slug) ?? 0));
  },

  async create(input) {
    const duplicate = await CategoryModel.findOne({ slug: input.slug }).exec();
    if (duplicate) {
      return {
        ok: false,
        status: 409,
        code: "CATEGORY_SLUG_EXISTS",
        message: "A category with this slug already exists.",
      };
    }

    const created = await CategoryModel.create(input);
    const productCount = await ProductModel.countDocuments({
      "category.slug": created.slug as CategorySlug,
    }).exec();
    return { ok: true, category: toRecord(created, productCount) };
  },

  async updateById(id, input) {
    if (!isValidId(id)) {
      return {
        ok: false,
        status: 404,
        code: "CATEGORY_NOT_FOUND",
        message: "Category not found.",
      };
    }

    const existing = await CategoryModel.findById(id).exec();
    if (!existing) {
      return {
        ok: false,
        status: 404,
        code: "CATEGORY_NOT_FOUND",
        message: "Category not found.",
      };
    }

    if (input.slug !== existing.slug) {
      const conflict = await CategoryModel.findOne({
        slug: input.slug,
        _id: { $ne: existing._id },
      }).exec();
      if (conflict) {
        return {
          ok: false,
          status: 409,
          code: "CATEGORY_SLUG_EXISTS",
          message: "Another category already uses this slug.",
        };
      }
    }

    const previousSlug = existing.slug;
    existing.name = input.name;
    existing.slug = input.slug;
    existing.description = input.description;
    existing.image = input.image;
    existing.imageAlt = input.imageAlt;
    existing.visible = input.visible;
    existing.sortOrder = input.sortOrder;
    await existing.save();

    if (previousSlug !== input.slug) {
      await ProductModel.updateMany(
        { "category.slug": previousSlug as CategorySlug },
        { $set: { "category.slug": input.slug as CategorySlug } },
      ).exec();
    }

    const productCount = await ProductModel.countDocuments({
      "category.slug": existing.slug as CategorySlug,
    }).exec();
    return { ok: true, category: toRecord(existing, productCount) };
  },

  async deleteById(id) {
    if (!isValidId(id)) {
      return {
        ok: false,
        status: 404,
        code: "CATEGORY_NOT_FOUND",
        message: "Category not found.",
      };
    }

    const existing = await CategoryModel.findById(id).exec();
    if (!existing) {
      return {
        ok: false,
        status: 404,
        code: "CATEGORY_NOT_FOUND",
        message: "Category not found.",
      };
    }

    const productCount = await ProductModel.countDocuments({
      "category.slug": existing.slug as CategorySlug,
    }).exec();
    if (productCount > 0) {
      return {
        ok: false,
        status: 409,
        code: "CATEGORY_IN_USE",
        message: `Cannot delete "${existing.name}" while ${productCount} product(s) belong to it. Reassign or archive those products first.`,
      };
    }

    await CategoryModel.deleteOne({ _id: existing._id }).exec();
    return { ok: true };
  },
};
