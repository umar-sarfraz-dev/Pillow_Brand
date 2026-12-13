import { describe, expect, it } from "vitest";
import type { Product } from "../types/product";
import { queryProductCatalog } from "./product-catalog";

const fixtureProducts: readonly Product[] = [
  {
    id: "zebra",
    slug: "zebra",
    name: "zebra pillow",
    description: "Soft cotton fill",
    category: { slug: "pillows" },
    status: "active",
  },
  {
    id: "alpha",
    slug: "alpha",
    name: "alpha sheet",
    description: "Smooth cotton bedding",
    category: { slug: "bedsheets" },
    status: "active",
  },
  {
    id: "mango",
    slug: "mango",
    name: "Mango cover",
    category: { slug: "pillow-covers" },
    status: "active",
  },
  {
    id: "pillow",
    slug: "pillow",
    name: "PILLOW insert",
    category: { slug: "pillows" },
    status: "active",
  },
  {
    id: "draft",
    slug: "draft",
    name: "Draft pillow",
    description: "Cotton draft",
    category: { slug: "pillows" },
    status: "draft",
  },
  {
    id: "archived",
    slug: "archived",
    name: "Archived sheet",
    description: "Cotton archived",
    category: { slug: "bedsheets" },
    status: "archived",
  },
];

describe("queryProductCatalog", () => {
  it("returns an empty result for an empty product collection", () => {
    expect(queryProductCatalog([], "")).toEqual([]);
  });

  it("searches product names", () => {
    expect(queryProductCatalog(fixtureProducts, "zebra")).toEqual([
      fixtureProducts[0],
    ]);
  });

  it("searches product descriptions", () => {
    expect(queryProductCatalog(fixtureProducts, "bedding")).toEqual([
      fixtureProducts[1],
    ]);
  });

  it("matches search text without regard to case", () => {
    expect(queryProductCatalog(fixtureProducts, "ALPHA")).toEqual([
      fixtureProducts[1],
    ]);
  });

  it("trims surrounding whitespace from search text", () => {
    expect(queryProductCatalog(fixtureProducts, "  PILLOW  ")).toEqual([
      fixtureProducts[0],
      fixtureProducts[3],
    ]);
  });

  it("returns every active product for an empty search", () => {
    expect(queryProductCatalog(fixtureProducts, "")).toEqual(
      fixtureProducts.slice(0, 4),
    );
  });

  it("filters by category", () => {
    expect(
      queryProductCatalog(fixtureProducts, "", "bedsheets"),
    ).toEqual([fixtureProducts[1]]);
  });

  it("applies search and category filters together", () => {
    expect(
      queryProductCatalog(fixtureProducts, "cotton", "bedsheets"),
    ).toEqual([fixtureProducts[1]]);
  });

  it("excludes draft and archived products", () => {
    const results = queryProductCatalog(fixtureProducts, "");

    expect(results).not.toContain(fixtureProducts[4]);
    expect(results).not.toContain(fixtureProducts[5]);
  });

  it("sorts names alphabetically in ascending order, ignoring case", () => {
    expect(
      queryProductCatalog(fixtureProducts, "", undefined, "name-asc").map(
        (product) => product.id,
      ),
    ).toEqual(["alpha", "mango", "pillow", "zebra"]);
  });

  it("sorts names alphabetically in descending order, ignoring case", () => {
    expect(
      queryProductCatalog(fixtureProducts, "", undefined, "name-desc").map(
        (product) => product.id,
      ),
    ).toEqual(["zebra", "pillow", "mango", "alpha"]);
  });

  it("preserves filtered order for an unknown sort identifier", () => {
    expect(
      queryProductCatalog(fixtureProducts, "", undefined, "unknown-sort"),
    ).toEqual(fixtureProducts.slice(0, 4));
  });

  it("does not mutate the input collection", () => {
    const originalOrder = [...fixtureProducts];

    const results = queryProductCatalog(
      fixtureProducts,
      "",
      undefined,
      "name-desc",
    );

    expect(results).not.toBe(fixtureProducts);
    expect(fixtureProducts).toEqual(originalOrder);
  });

  it("handles products without descriptions", () => {
    expect(queryProductCatalog([fixtureProducts[2]], "mango")).toEqual([
      fixtureProducts[2],
    ]);
  });

  it("returns no products when nothing matches", () => {
    expect(queryProductCatalog(fixtureProducts, "not-a-match")).toEqual([]);
  });
});
