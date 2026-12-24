import { describe, expect, it } from "vitest";
import {
  countActiveProductFilters,
  isPriceRangeWithinBounds,
  parseProductFilters,
  serializeProductFilters,
} from "./product-filters";
import { emptyProductFilters } from "../types/product-filters";

describe("product filter URL state", () => {
  it("parses repeated supported values and valid minor-unit price bounds", () => {
    expect(
      parseProductFilters(
        new URLSearchParams(
          "category=pillows&category=bedsheets&color=Almond&size=Queen&minPrice=2000&maxPrice=9000&currency=PKR",
        ),
      ),
    ).toEqual({
      ...emptyProductFilters,
      categories: ["pillows", "bedsheets"],
      colors: ["Almond"],
      sizes: ["Queen"],
      minPriceMinor: 2000,
      maxPriceMinor: 9000,
      currency: "PKR",
    });
  });

  it("ignores unsupported values and invalid price ranges", () => {
    expect(
      parseProductFilters(
        new URLSearchParams(
          "color=Magenta&size=Tiny&minPrice=9000&maxPrice=2000&currency=PKR",
        ),
      ),
    ).toEqual(emptyProductFilters);
  });

  it("rejects price inputs outside the available range", () => {
    expect(isPriceRangeWithinBounds(2000, 9000, 2000, 9000)).toBe(true);
    expect(isPriceRangeWithinBounds(9001, undefined, 2000, 9000)).toBe(false);
    expect(isPriceRangeWithinBounds(undefined, 1999, 2000, 9000)).toBe(false);
    expect(isPriceRangeWithinBounds(8000, 7000, 2000, 9000)).toBe(false);
  });

  it("serializes filters without losing search, sort, or page state", () => {
    const params = serializeProductFilters(
      new URLSearchParams("q=linen&sort=name-desc&page=3&category=bedsheets"),
      {
        ...emptyProductFilters,
        categories: ["pillows", "bedsheets"],
        colors: ["Cashmere"],
      },
    );

    expect(params.get("q")).toBe("linen");
    expect(params.get("sort")).toBe("name-desc");
    expect(params.get("page")).toBe("3");
    expect(params.getAll("category")).toEqual(["pillows", "bedsheets"]);
    expect(params.getAll("color")).toEqual(["Cashmere"]);
  });

  it("clears filter keys while retaining unrelated URL state", () => {
    const params = serializeProductFilters(
      new URLSearchParams(
        "q=linen&sort=name-asc&page=2&category=pillows&minPrice=1000&currency=PKR",
      ),
      emptyProductFilters,
    );

    expect(params.toString()).toBe("q=linen&sort=name-asc&page=2");
    expect(
      countActiveProductFilters({
        ...emptyProductFilters,
        categories: ["pillows"],
        minPriceMinor: 1000,
        currency: "PKR",
      }),
    ).toBe(2);
  });
});
