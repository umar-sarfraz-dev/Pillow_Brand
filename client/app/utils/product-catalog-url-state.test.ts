import { describe, expect, it } from "vitest";
import type { Product } from "../types/product";
import {
  parseProductCatalogSearchQuery,
  queryProductCatalogFromSearchParams,
  serializeProductCatalogSearchQuery,
} from "./product-catalog-url-state";

const fixtureProducts: readonly Product[] = [
  {
    id: "white-sheet",
    slug: "white-sheet",
    name: "White Cotton Sheet",
    category: { slug: "bedsheets" },
    status: "active",
  },
  {
    id: "azure-sheet",
    slug: "azure-sheet",
    name: "Azure Cotton Sheet",
    category: { slug: "bedsheets" },
    status: "active",
  },
  {
    id: "cotton-pillow",
    slug: "cotton-pillow",
    name: "Cotton Pillow",
    category: { slug: "pillows" },
    status: "active",
  },
  {
    id: "draft-sheet",
    slug: "draft-sheet",
    name: "Cotton Draft Sheet",
    category: { slug: "bedsheets" },
    status: "draft",
  },
];

describe("parseProductCatalogSearchQuery", () => {
  it("trims search text and accepts an allowed sort identifier", () => {
    expect(
      parseProductCatalogSearchQuery(
        new URLSearchParams("q=%20cotton%20&sort=name-asc"),
      ),
    ).toEqual({ q: "cotton", sort: "name-asc" });
  });

  it("ignores invalid sorts and empty search text", () => {
    expect(
      parseProductCatalogSearchQuery(
        new URLSearchParams("q=%20&sort=price-asc"),
      ),
    ).toEqual({});
  });
});

describe("serializeProductCatalogSearchQuery", () => {
  it("preserves unrelated parameters and drops empty or unsupported state", () => {
    const original = new URLSearchParams("page=2&q=old&sort=name-asc");
    const originalValue = original.toString();
    const result = serializeProductCatalogSearchQuery(original, {
      q: "  ",
      sort: "price-asc",
    });

    expect(result).not.toBe(original);
    expect(result.toString()).toBe("page=2");
    expect(original.toString()).toBe(originalValue);
  });

  it("serializes trimmed search and an allowed sort", () => {
    const result = serializeProductCatalogSearchQuery(
      new URLSearchParams("page=2"),
      { q: "  cotton ", sort: "name-desc" },
    );

    expect(result.toString()).toBe("page=2&q=cotton&sort=name-desc");
  });

  it("removes sorting when the default relevance option is selected", () => {
    const result = serializeProductCatalogSearchQuery(
      new URLSearchParams("q=cotton&sort=name-desc"),
      { q: "cotton" },
    );

    expect(result.toString()).toBe("q=cotton");
  });
});

describe("queryProductCatalogFromSearchParams", () => {
  it("combines category, search, and sorting from URL state", () => {
    const results = queryProductCatalogFromSearchParams(
      fixtureProducts,
      new URLSearchParams("q=cotton&sort=name-desc"),
      "bedsheets",
    );

    expect(results.map((product) => product.id)).toEqual([
      "white-sheet",
      "azure-sheet",
    ]);
  });

  it("returns no products for an empty collection", () => {
    expect(
      queryProductCatalogFromSearchParams(
        [],
        new URLSearchParams("q=cotton"),
      ),
    ).toEqual([]);
  });

  it("returns active products only", () => {
    expect(
      queryProductCatalogFromSearchParams(
        fixtureProducts,
        new URLSearchParams("q=cotton"),
      ).map((product) => product.id),
    ).toEqual(["white-sheet", "azure-sheet", "cotton-pillow"]);
  });
});
