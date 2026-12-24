import assert from "node:assert/strict";
import mongoose from "mongoose";
import test from "node:test";
import { ProductModel, productSchema } from "./product.ts";

const validProduct = {
  slug: "sample-pillow",
  name: "  Sample Pillow  ",
  category: { slug: "pillows" },
  description: "  Test-only description.  ",
  images: [{ url: "/images/sample.webp", altText: "" }],
  price: { amountMinor: 12000, currency: "pkr" },
  salePrice: { amountMinor: 10000, currency: "PKR" },
  variants: [
    {
      id: "sample-size",
      options: [{ name: "Size", value: "Sample" }],
      price: { amountMinor: 12000, currency: "PKR" },
      salePrice: { amountMinor: 10000, currency: "PKR" },
      images: [{ url: "/images/sample-variant.webp", altText: "" }],
    },
  ],
  materials: [{ name: "Test material", compositionPercent: 100 }],
  dimensions: { unit: "cm", length: 1, width: 1, height: 1 },
  careInstructions: ["Test-only care instruction."],
  seo: { title: "Test title", description: "Test description" },
  status: "draft",
};

function validationError(error: unknown): error is mongoose.Error.ValidationError {
  return error instanceof mongoose.Error.ValidationError;
}

test("valid product input passes and normalizes trimmed and case-folded fields", async () => {
  const product = new ProductModel(validProduct);

  await product.validate();

  assert.equal(product.slug, "sample-pillow");
  assert.equal(product.name, "Sample Pillow");
  assert.equal(product.description, "Test-only description.");
  assert.equal(product.price?.currency, "PKR");
  assert.equal(product.detailsStatus, "complete");
  assert.equal(product.images?.[0]?.altText, "");
  assert.equal(productSchema.options.timestamps, true);

  const serializedProduct = product.toJSON();
  assert.equal(serializedProduct.id, product._id.toString());
  assert.equal("_id" in serializedProduct, false);
  assert.equal("__v" in serializedProduct, false);
  assert.equal("createdAt" in serializedProduct, false);
  assert.equal("updatedAt" in serializedProduct, false);
});

test("incomplete catalogue products can omit prices and are marked coming soon", async () => {
  const product = new ProductModel({
    slug: "pillow-image-preview",
    name: "Pillow",
    category: { slug: "pillows" },
    images: [{ url: "/images/pillow.webp", altText: "Pillow." }],
    status: "active",
    detailsStatus: "coming-soon",
  });

  test("stock quantity is optional and must be a non-negative integer", async () => {
    const valid = new ProductModel({
      ...validProduct,
      stockQuantity: 0,
    });
    await valid.validate();
    assert.equal(valid.stockQuantity, 0);

    for (const stockQuantity of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      const invalid = new ProductModel({ ...validProduct, stockQuantity });
      await assert.rejects(invalid.validate(), (error: unknown) => {
        assert(validationError(error));
        assert("stockQuantity" in error.errors);
        return true;
      });
    }
  });

  await product.validate();

  assert.equal(product.price, undefined);
  assert.equal(product.detailsStatus, "coming-soon");
});

test("required identity, category, and status fields are validated", async () => {
  const product = new ProductModel({});

  await assert.rejects(product.validate(), (error: unknown) => {
    assert(validationError(error));
    assert("slug" in error.errors);
    assert("name" in error.errors);
    assert("category" in error.errors);
    assert("status" in error.errors);
    return true;
  });
});

test("prices must be non-negative integer minor-unit amounts", async () => {
  const product = new ProductModel({
    ...validProduct,
    price: { amountMinor: -1, currency: "PKR" },
  });

  await assert.rejects(product.validate(), (error: unknown) => {
    assert(validationError(error));
    assert("price.amountMinor" in error.errors);
    return true;
  });

  const fractionalPrice = new ProductModel({
    ...validProduct,
    price: { amountMinor: 10.5, currency: "PKR" },
    salePrice: undefined,
  });

  await assert.rejects(fractionalPrice.validate(), (error: unknown) => {
    assert(validationError(error));
    assert("price.amountMinor" in error.errors);
    return true;
  });
});

test("sale prices require a lower regular price in the same currency", async () => {
  for (const salePrice of [
    { amountMinor: 12000, currency: "PKR" },
    { amountMinor: 10000, currency: "USD" },
  ]) {
    const product = new ProductModel({ ...validProduct, salePrice });

    await assert.rejects(product.validate(), (error: unknown) => {
      assert(validationError(error));
      assert("salePrice" in error.errors);
      return true;
    });
  }

  const saleWithoutRegularPrice = new ProductModel({
    ...validProduct,
    price: undefined,
  });

  await assert.rejects(saleWithoutRegularPrice.validate(), (error: unknown) => {
    assert(validationError(error));
    assert("salePrice" in error.errors);
    return true;
  });

  const invalidVariantSale = new ProductModel({
    ...validProduct,
    variants: [
      {
        ...validProduct.variants[0],
        salePrice: { amountMinor: 12000, currency: "PKR" },
      },
    ],
  });

  await assert.rejects(invalidVariantSale.validate(), (error: unknown) => {
    assert(validationError(error));
    assert("variants.0.salePrice" in error.errors);
    return true;
  });
});

test("slug has a declared unique database index", () => {
  const slugIndex = productSchema
    .indexes()
    .find(([fields]) => "slug" in fields);

  assert(slugIndex);
  assert.deepEqual(slugIndex[0], { slug: 1 });
  assert.equal(slugIndex[1].unique, true);
});

test("strict schema rejects unsupported product fields", () => {
  assert.throws(
    () => new ProductModel({ ...validProduct, stock: 5 }),
    mongoose.Error.StrictModeError,
  );
});
