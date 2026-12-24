import { describe, expect, it } from "vitest";
import {
  fetchProductFilterFacets,
  fetchProductBySlug,
  fetchProductSamples,
  fetchProducts,
  parsePositivePageParam,
} from "./product-api.server";

describe("product-api.server", () => {
  it("parses positive page query parameters safely", () => {
    expect(parsePositivePageParam(null)).toBe(1);
    expect(parsePositivePageParam("0")).toBe(1);
    expect(parsePositivePageParam("-2")).toBe(1);
    expect(parsePositivePageParam("abc")).toBe(1);
    expect(parsePositivePageParam("3")).toBe(3);
  });

  it("fetches product listings with category and pagination parameters", async () => {
    let requestedUrl = "";
    const mockFetch: typeof fetch = async (input) => {
      requestedUrl = String(input);
      return new Response(
        JSON.stringify({
          products: [
            {
              id: "1",
              slug: "cotton-pillow",
              name: "Cotton Pillow",
              category: { slug: "pillows" },
              status: "active",
            },
          ],
          pagination: { page: 2, limit: 10, total: 15, totalPages: 2 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const result = await fetchProducts(
      { page: 2, limit: 10, category: "pillows" },
      mockFetch,
    );

    expect(requestedUrl).toContain("/api/products?page=2&limit=10&category=pillows");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.products).toHaveLength(1);
      expect(result.products[0]?.slug).toBe("cotton-pillow");
      expect(result.pagination).toEqual({
        page: 2,
        limit: 10,
        total: 15,
        totalPages: 2,
      });
    }
  });

  it("sends multi-select and price filters to the product API", async () => {
    let requestedUrl = "";
    const mockFetch: typeof fetch = async (input) => {
      requestedUrl = String(input);
      return new Response(
        JSON.stringify({
          products: [],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
        }),
        { status: 200 },
      );
    };

    await fetchProducts(
      {
        filters: {
          categories: ["pillows", "bedsheets"],
          colors: ["Almond"],
          sizes: ["Queen"],
          sleeperPositions: [],
          lofts: [],
          materials: [],
          minPriceMinor: 1200,
          currency: "PKR",
        },
      },
      mockFetch,
    );

    const requested = new URL(requestedUrl);
    expect(requested.searchParams.getAll("category")).toEqual([
      "pillows",
      "bedsheets",
    ]);
    expect(requested.searchParams.get("color")).toBe("Almond");
    expect(requested.searchParams.get("size")).toBe("Queen");
    expect(requested.searchParams.get("minPrice")).toBe("1200");
    expect(requested.searchParams.get("currency")).toBe("PKR");
  });

  it("fetches API facet counts without pagination parameters", async () => {
    let requestedUrl = "";
    const mockFetch: typeof fetch = async (input) => {
      requestedUrl = String(input);
      return new Response(
        JSON.stringify({
          facets: {
            categories: [{ value: "pillows", count: 8 }],
            colors: [],
            sizes: [],
            sleeperPositions: [],
            lofts: [],
            materials: [],
            price: { currency: "PKR", minPriceMinor: 1000, maxPriceMinor: 5000 },
          },
        }),
        { status: 200 },
      );
    };

    const result = await fetchProductFilterFacets(
      {
        categories: ["pillows"],
        colors: [],
        sizes: [],
        sleeperPositions: [],
        lofts: [],
        materials: [],
      },
      "linen",
      mockFetch,
    );

    expect(requestedUrl).toContain("/api/products/facets?category=pillows&q=linen");
    expect(requestedUrl).not.toContain("page=");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.facets.categories[0]?.count).toBe(8);
      expect(result.facets.price?.currency).toBe("PKR");
    }
  });

  it("handles an empty product catalog cleanly", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          products: [],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
        }),
        { status: 200 },
      );

    const result = await fetchProducts({}, mockFetch);
    expect(result).toEqual({
      ok: true,
      products: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
  });

  it("fetches only valid non-purchasable development image samples", async () => {
    let requestedUrl = "";
    const mockFetch: typeof fetch = async (input) => {
      requestedUrl = String(input);
      return new Response(
        JSON.stringify({
          samples: [
            {
              id: "sample-id",
              slug: "white-pillow",
              source: "sample",
              name: "White pillow",
              category: "Pillows",
              image: "/images/white-pillow.jpg",
              altText: "White pillow",
              detailsStatus: "coming-soon",
              purchasable: false,
            },
          ],
        }),
        { status: 200 },
      );
    };

    const result = await fetchProductSamples(mockFetch);

    expect(requestedUrl).toContain("/api/dev/product-samples");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.samples).toHaveLength(1);
      expect(result.samples[0]?.purchasable).toBe(false);
    }
  });

  it("rejects malformed or purchasable development sample responses", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          samples: [
            {
              id: "sample-id",
              slug: "white-pillow",
              source: "sample",
              name: "White pillow",
              category: "Pillows",
              image: "/images/white-pillow.jpg",
              altText: "White pillow",
              detailsStatus: "coming-soon",
              purchasable: true,
            },
          ],
        }),
        { status: 200 },
      );

    expect(await fetchProductSamples(mockFetch)).toEqual({
      ok: false,
      error: "Received an unexpected response from image samples.",
    });
  });

  it("returns a safe error when the backend is unavailable", async () => {
    const mockFetch: typeof fetch = async () => {
      throw new Error("ECONNREFUSED");
    };

    const listResult = await fetchProducts({}, mockFetch);
    expect(listResult.ok).toBe(false);
    if (!listResult.ok) {
      expect(listResult.error).not.toContain("ECONNREFUSED");
    }

    const detailResult = await fetchProductBySlug("cotton-pillow", mockFetch);
    expect(detailResult.ok).toBe(false);
    if (!detailResult.ok) {
      expect(detailResult.notFound).toBe(false);
    }
  });

  it("fetches product detail by slug and handles 404 or invalid slugs", async () => {
    const invalidResult = await fetchProductBySlug("Invalid Slug!");
    expect(invalidResult).toEqual({
      ok: false,
      notFound: true,
      error: "Product not found.",
    });

    const notFoundFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ error: { code: "PRODUCT_NOT_FOUND" } }), {
        status: 404,
      });
    const missingResult = await fetchProductBySlug("missing-pillow", notFoundFetch);
    expect(missingResult).toEqual({
      ok: false,
      notFound: true,
      error: "Product not found.",
    });

    const okFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          product: {
            id: "1",
            slug: "cotton-pillow",
            name: "Cotton Pillow",
            category: { slug: "pillows" },
            status: "active",
          },
        }),
        { status: 200 },
      );
    const okResult = await fetchProductBySlug("cotton-pillow", okFetch);
    expect(okResult.ok).toBe(true);
    if (okResult.ok) {
      expect(okResult.product.name).toBe("Cotton Pillow");
    }
  });
});
