import { describe, expect, it } from "vitest";
import type { Product } from "../types/product";
import {
  getActiveProductBySlug,
  getActiveProducts,
  getActiveProductsByCategory,
  products,
} from "./products";

const fixtureProducts: readonly Product[] = [
  {
    id: "active-bedsheet",
    slug: "active-bedsheet",
    name: "Active bedsheet fixture",
    category: { slug: "bedsheets" },
    status: "active",
  },
  {
    id: "active-pillow",
    slug: "active-pillow",
    name: "Active pillow fixture",
    category: { slug: "pillows" },
    status: "active",
  },
  {
    id: "draft-bedsheet",
    slug: "draft-bedsheet",
    name: "Draft bedsheet fixture",
    category: { slug: "bedsheets" },
    status: "draft",
  },
  {
    id: "archived-bedsheet",
    slug: "archived-bedsheet",
    name: "Archived bedsheet fixture",
    category: { slug: "bedsheets" },
    status: "archived",
  },
];

describe("products data", () => {
  it("starts with an empty product collection", () => {
    expect(products).toEqual([]);
    expect(getActiveProducts()).toEqual([]);
  });
});

describe("getActiveProducts", () => {
  it("returns active products", () => {
    expect(getActiveProducts(fixtureProducts)).toEqual([
      fixtureProducts[0],
      fixtureProducts[1],
    ]);
  });

  it("excludes draft products", () => {
    expect(getActiveProducts(fixtureProducts)).not.toContain(
      fixtureProducts[2],
    );
  });

  it("excludes archived products", () => {
    expect(getActiveProducts(fixtureProducts)).not.toContain(
      fixtureProducts[3],
    );
  });
});

describe("getActiveProductsByCategory", () => {
  it("returns active products in the requested category", () => {
    expect(
      getActiveProductsByCategory("bedsheets", fixtureProducts),
    ).toEqual([fixtureProducts[0]]);
  });

  it("excludes products from other categories", () => {
    expect(
      getActiveProductsByCategory("pillows", fixtureProducts),
    ).toEqual([fixtureProducts[1]]);
  });
});

describe("getActiveProductBySlug", () => {
  it("returns the matching active product", () => {
    expect(
      getActiveProductBySlug("active-pillow", fixtureProducts),
    ).toBe(fixtureProducts[1]);
  });

  it("returns undefined for an unknown slug", () => {
    expect(
      getActiveProductBySlug("unknown-product", fixtureProducts),
    ).toBeUndefined();
  });

  it("does not return a draft product by slug", () => {
    expect(
      getActiveProductBySlug("draft-bedsheet", fixtureProducts),
    ).toBeUndefined();
  });

  it("does not return an archived product by slug", () => {
    expect(
      getActiveProductBySlug("archived-bedsheet", fixtureProducts),
    ).toBeUndefined();
  });
});
