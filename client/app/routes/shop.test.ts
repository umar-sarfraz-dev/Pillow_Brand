import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { createRoutesStub } from "react-router";
import { describe, expect, it } from "vitest";
import {
  emptyProductFilterFacets,
  emptyProductFilters,
} from "../types/product-filters";
import Shop, { type ShopLoaderData } from "./shop";

const defaultLoaderData: ShopLoaderData = {
  products: [],
  pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
  apiError: null,
  filters: emptyProductFilters,
  facets: emptyProductFilterFacets,
  filterError: null,
};

function renderShop(
  path: string,
  loaderData: Partial<ShopLoaderData> = {},
): string {
  const resolvedLoaderData = { ...defaultLoaderData, ...loaderData };
  const Stub = createRoutesStub([
    {
      path: "/shop",
      Component: () => createElement(Shop, { loaderData: resolvedLoaderData }),
    },
  ]);

  return renderToString(createElement(Stub, { initialEntries: [path] }));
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

  it("renders the responsive filter entry point and schema-backed category group", () => {
    const markup = renderShop("/shop");

    expect(markup).toContain(">Category</span>");
    expect(markup).toContain(">Filters</button>");
    expect(markup).not.toContain(">Color</span>");
    expect(markup).not.toContain(">Price</span>");
    expect(markup).not.toContain(">Availability</span>");
  });

  it("does not display zero facet counts when facet data is unavailable", () => {
    const markup = renderShop("/shop", {
      facets: null,
      filterError: "Filter counts are unavailable.",
    });
    const categoryGroup =
      markup.match(
        /<section class="shop-filters__group">[\s\S]*?<\/section>/,
      )?.[0] ?? "";

    expect(markup).toContain("Filter counts are unavailable.");
    expect(categoryGroup).not.toContain('disabled=""');
    expect(categoryGroup).not.toContain("shop-filters__option-count");
  });

  it("shows the empty state when the API has no product records", () => {
    const markup = renderShop("/shop");

    expect(markup).toContain("No active products to display");
    expect(markup).not.toContain("Details coming soon");
  });

  it("renders a no-results state for an unmatched URL search", () => {
    const markup = renderShop("/shop?q=linen");

    expect(markup).toContain("No products match your search");
    expect(markup).toContain("Try a different search term.");
  });

  it("renders API products with links, pagination, and without invented prices", () => {
    const markup = renderShop("/shop?page=2", {
      products: [
        {
          id: "prod-1",
          slug: "percale-sheet",
          name: "Percale Cotton Sheet",
          category: { slug: "bedsheets" },
          images: [
            {
              url: "/images/optimized/bedsheet-product-shot.webp",
              altText: "Folded bedsheet against a neutral background.",
            },
          ],
          detailsStatus: "coming-soon",
          status: "active",
        },
      ],
      pagination: { page: 2, limit: 20, total: 25, totalPages: 2 },
      apiError: null,
    });
    const productList =
      markup.split('aria-label="Products"')[1]?.split("</ul>")[0] ?? "";

    expect(markup).toContain("Percale Cotton Sheet");
    expect(markup).toContain('href="/products/percale-sheet"');
    expect(productList).toContain("Percale Cotton Sheet");
    expect(productList).toContain('data-product-source="api"');
    expect(productList).toContain("Details coming soon");
    expect(productList).toContain("/images/optimized/bedsheet-product-shot.webp");
    expect(productList).not.toContain('data-product-source="sample"');
    expect(markup).toContain("Page 2 of 2");
    expect(markup).toContain("Previous");
    expect(markup).not.toContain("PKR");
  });

  it("renders an error state when the backend catalog is unavailable", () => {
    const markup = renderShop("/shop", {
      products: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      apiError: "Unable to connect to the product catalog right now.",
    });

    expect(markup).toContain("Catalog unavailable");
    expect(markup).toContain("Unable to connect to the product catalog right now.");
    expect(markup).not.toContain('data-product-source="sample"');
  });

  it("renders active filter chips from preserved URL state", () => {
    const markup = renderShop("/shop?q=linen&sort=name-desc&category=pillows", {
      filters: {
        ...emptyProductFilters,
        categories: ["pillows"],
      },
    });

    expect(markup).toContain("Pillows");
    expect(markup).toContain('aria-label="Active filters"');
    expect(markup).toContain('aria-label="Remove Pillows filter"');
    expect(markup).toContain('value="name-desc" selected=""');
    expect(markup).toContain('value="linen"');
  });
});
