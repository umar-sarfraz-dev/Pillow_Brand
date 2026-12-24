import { isValidObjectId } from "mongoose";
import type { CategorySlug } from "../../../client/app/data/categories.ts";
import type {
  Money,
  Product,
  ProductStatus,
} from "../../../client/app/types/product.ts";
import { ProductModel } from "../models/product.ts";

export type ProductCreateInput = Omit<Product, "id">;
export type ProductUpdateInput = Omit<
  Partial<ProductCreateInput>,
  "price" | "salePrice" | "stockQuantity"
> & {
  price?: Money | null;
  salePrice?: Money | null;
  stockQuantity?: number | null;
};

export interface AdminProductListOptions {
  skip: number;
  limit: number;
  category?: CategorySlug;
  status?: ProductStatus;
}

export interface ProductAdminRepository {
  listAll(
    options: AdminProductListOptions,
  ): Promise<{ products: Product[]; total: number }>;
  findById(id: string): Promise<Product | null>;
  create(input: ProductCreateInput): Promise<Product>;
  updateById(id: string, input: ProductUpdateInput): Promise<Product | null>;
  archiveById(id: string): Promise<Product | null>;
}

export function isValidProductId(id: string): boolean {
  return isValidObjectId(id) && /^[a-f0-9]{24}$/i.test(id);
}

export const productAdminRepository: ProductAdminRepository = {
  async listAll({ skip, limit, category, status }) {
    const filter = {
      ...(category ? { "category.slug": category } : {}),
      ...(status ? { status } : {}),
    };

    const [products, total] = await Promise.all([
      ProductModel.find(filter).sort({ updatedAt: -1, slug: 1 }).skip(skip).limit(limit).exec(),
      ProductModel.countDocuments(filter).exec(),
    ]);

    return {
      products: products.map((product) => product.toJSON()),
      total,
    };
  },

  async findById(id) {
    if (!isValidProductId(id)) return null;
    const product = await ProductModel.findById(id).exec();
    return product ? product.toJSON() : null;
  },

  async create(input) {
    const product = await ProductModel.create(input);
    return product.toJSON();
  },

  async updateById(id, input) {
    if (!isValidProductId(id)) return null;

    const existing = await ProductModel.findById(id).exec();
    if (!existing) return null;

    const update = { ...input };
    if (update.price === null) {
      existing.set("price", undefined);
      delete update.price;
    }
    if (update.salePrice === null) {
      existing.set("salePrice", undefined);
      delete update.salePrice;
    }
    if (update.stockQuantity === null) {
      existing.set("stockQuantity", undefined);
      delete update.stockQuantity;
    }
    existing.set(update);
    await existing.save();
    return existing.toJSON();
  },

  async archiveById(id) {
    if (!isValidProductId(id)) return null;

    const existing = await ProductModel.findById(id).exec();
    if (!existing) return null;

    if (existing.status !== "archived") {
      existing.set({ status: "archived" });
      await existing.save();
    }

    return existing.toJSON();
  },
};
