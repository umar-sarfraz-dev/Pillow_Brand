import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import ProductDetailPage, { type ProductDetailLoaderData } from "./product";

function renderProductPage(loaderData: ProductDetailLoaderData): string {
  return renderToString(
    createElement(
      MemoryRouter,
      null,
      createElement(ProductDetailPage, { loaderData }),
    ),
  );
}

describe("ProductDetailPage", () => {
  it("renders real product details without invented reviews or stock", () => {
    const markup = renderProductPage({
      product: {
        id: "p-1",
        slug: "organic-cotton-pillow",
        name: "Organic Cotton Pillow",
        category: { slug: "pillows" },
        description: "Breathable cotton percale shell.",
        price: { amountMinor: 450000, currency: "PKR" },
        materials: [{ name: "Organic Cotton", compositionPercent: 100 }],
        status: "active",
      },
      apiError: null,
    });

    expect(markup).toContain("Organic Cotton Pillow");
    expect(markup).toContain("Breathable cotton percale shell.");
    expect(markup).toContain("Organic Cotton (100%)");
    expect(markup).toContain("Image unavailable");
    expect(markup).not.toContain("In stock");
    expect(markup).not.toContain("Reviews");
  });

  it("does not offer purchase controls for items with details coming soon", () => {
    const markup = renderProductPage({
      product: {
        id: "p-coming-soon",
        slug: "white-pillow",
        name: "White Pillow",
        category: { slug: "pillows" },
        images: [
          {
            url: "/images/white-pillow-yellow-backdrop.jpg",
            altText: "White pillow photographed against a yellow backdrop.",
          },
        ],
        status: "active",
        detailsStatus: "coming-soon",
      },
      apiError: null,
    });

    expect(markup).toContain("Details coming soon");
    expect(markup).toContain("not available for purchase");
    expect(markup).not.toContain("Add to Cart");
    expect(markup).not.toContain('aria-label="Quantity selector"');
    expect(markup).not.toContain("product-detail__price");
  });

  it("renders an error state when backend product lookup fails", () => {
    const markup = renderProductPage({
      product: null,
      apiError: "Unable to connect to the product catalog right now.",
    });

    expect(markup).toContain("Product unavailable");
    expect(markup).toContain("Unable to connect to the product catalog right now.");
  });
});
