import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import Shop from "./shop";

function renderShop(path: string): string {
  return renderToString(
    createElement(
      MemoryRouter,
      { initialEntries: [path] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: "/shop",
          element: createElement(Shop),
        }),
      ),
    ),
  );
}

describe("Shop catalog controls", () => {
  it("initializes search and sort controls from the URL", () => {
    const markup = renderShop("/shop?q=%20cotton%20&sort=name-desc");

    expect(markup).toContain('value="cotton"');
    expect(markup).toContain('value="name-desc" selected=""');
    expect(markup).toContain('for="shop-search">Search products</label>');
    expect(markup).toContain('for="shop-sort">Sort by</label>');
  });

  it("selects relevance when the sort parameter is absent", () => {
    const markup = renderShop("/shop");

    expect(markup).toContain('value="" selected=""');
  });

  it("renders a catalog empty state when no products exist", () => {
    const markup = renderShop("/shop");

    expect(markup).toContain("No products to display");
    expect(markup).toContain("There are no product listings in the catalog.");
  });

  it("renders a no-results state for an unmatched URL search", () => {
    const markup = renderShop("/shop?q=linen");

    expect(markup).toContain("No products match your search");
    expect(markup).toContain("Try a different search term.");
  });
});
