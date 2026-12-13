import { describe, expect, it } from "vitest";
import {
  normalizeSearchText,
  parseSearchQuery,
  serializeSearchQuery,
  type SearchQueryState,
} from "./search-query";

const allowedSortIds = ["allowed-sort"] as const;

describe("normalizeSearchText", () => {
  it("trims surrounding whitespace", () => {
    expect(normalizeSearchText("  bedding  ")).toBe("bedding");
  });

  it("returns undefined for empty and whitespace-only text", () => {
    expect(normalizeSearchText("")).toBeUndefined();
    expect(normalizeSearchText(" \t\n ")).toBeUndefined();
  });

  it("safely handles null and undefined inputs", () => {
    expect(normalizeSearchText(null)).toBeUndefined();
    expect(normalizeSearchText(undefined)).toBeUndefined();
  });
});

describe("parseSearchQuery", () => {
  it("parses valid q and sort parameters", () => {
    expect(
      parseSearchQuery(
        new URLSearchParams("q=%20bedding%20&sort=allowed-sort"),
        allowedSortIds,
      ),
    ).toEqual({ q: "bedding", sort: "allowed-sort" });
  });

  it("ignores invalid sort identifiers", () => {
    expect(
      parseSearchQuery(
        new URLSearchParams("q=bedding&sort=unknown"),
        allowedSortIds,
      ),
    ).toEqual({ q: "bedding" });
  });

  it("returns an empty state when parameters are missing", () => {
    expect(parseSearchQuery(new URLSearchParams(), allowedSortIds)).toEqual({});
  });

  it("ignores empty search and sort parameters", () => {
    expect(
      parseSearchQuery(
        new URLSearchParams("q=%20%20&sort="),
        allowedSortIds,
      ),
    ).toEqual({});
  });

  it("uses the first value for duplicate q and sort parameters", () => {
    expect(
      parseSearchQuery(
        new URLSearchParams(
          "q=%20first%20&q=second&sort=allowed-sort&sort=unknown",
        ),
        allowedSortIds,
      ),
    ).toEqual({ q: "first", sort: "allowed-sort" });
  });
});

describe("serializeSearchQuery", () => {
  it("preserves unrelated parameters", () => {
    const result = serializeSearchQuery(
      new URLSearchParams("page=2&tag=one&tag=two"),
      { q: "bedding" },
      allowedSortIds,
    );

    expect(result.get("page")).toBe("2");
    expect(result.getAll("tag")).toEqual(["one", "two"]);
    expect(result.get("q")).toBe("bedding");
  });

  it("removes existing q when the search text is empty", () => {
    const result = serializeSearchQuery(
      new URLSearchParams("q=old&sort=allowed-sort"),
      { q: " \t ", sort: "allowed-sort" },
      allowedSortIds,
    );

    expect(result.has("q")).toBe(false);
    expect(result.get("sort")).toBe("allowed-sort");
  });

  it("removes existing sort when the state has an invalid sort identifier", () => {
    const result = serializeSearchQuery(
      new URLSearchParams("sort=allowed-sort"),
      { sort: "unknown" },
      allowedSortIds,
    );

    expect(result.has("sort")).toBe(false);
  });

  it("removes an existing sort when the state omits sort", () => {
    const result = serializeSearchQuery(
      new URLSearchParams("sort=allowed-sort"),
      {},
      allowedSortIds,
    );

    expect(result.has("sort")).toBe(false);
  });

  it("serializes valid search state", () => {
    const result = serializeSearchQuery(
      new URLSearchParams("page=2"),
      { q: "  bedding ", sort: "allowed-sort" },
      allowedSortIds,
    );

    expect(result.toString()).toBe(
      "page=2&q=bedding&sort=allowed-sort",
    );
  });

  it("supports generic sort identifier types", () => {
    type SortIdentifier = "first-sort" | "second-sort";
    const sortIds: readonly SortIdentifier[] = ["first-sort", "second-sort"];
    const state: SearchQueryState<SortIdentifier> = {
      sort: "second-sort",
    };
    const serialized = serializeSearchQuery(
      new URLSearchParams(),
      state,
      sortIds,
    );
    const parsed = parseSearchQuery(serialized, sortIds);
    const parsedSort: SortIdentifier | undefined = parsed.sort;

    expect(parsedSort).toBe("second-sort");
  });

  it("does not mutate the original URLSearchParams", () => {
    const original = new URLSearchParams("page=2&q=old&sort=allowed-sort");
    const originalValue = original.toString();

    serializeSearchQuery(
      original,
      { q: "new", sort: "allowed-sort" },
      allowedSortIds,
    );

    expect(original.toString()).toBe(originalValue);
  });
});
