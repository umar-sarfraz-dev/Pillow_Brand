import { useEffect, useState, type FormEvent } from "react";
import type { Route } from "./+types/shop";
import { useNavigation, useSearchParams } from "react-router";
import { CategoryCard, ProductCard } from "../components";
import { ShopFilterSidebar } from "../components/ShopFilterSidebar";
import { Button, Input, Link, Select } from "../components/ui";
import { categories, getCategoryBySlug } from "../data/categories";
import {
  fetchProductFilterFacets,
  fetchProducts,
  parsePositivePageParam,
  type ProductPagination,
} from "../services/product-api.server";
import type { Product } from "../types/product";
import {
  emptyProductFilterFacets,
  emptyProductFilters,
} from "../types/product-filters";
import type {
  ProductFilterFacets,
  ProductFilters,
} from "../types/product-filters";
import { formatMoney } from "../utils/format-money";
import {
  parseProductCatalogSearchQuery,
  queryProductCatalogFromSearchParams,
  serializeProductCatalogSearchQuery,
  type ProductCatalogSearchQuery,
} from "../utils/product-catalog-url-state";
import {
  clearProductFilters,
  countActiveProductFilters,
  parseProductFilters,
  serializeProductFilters,
} from "../utils/product-filters";
import { normalizeSearchText } from "../utils/search-query";
import { buildSeoMeta } from "../utils/seo";
import "./catalogue.css";

export interface ShopLoaderData {
  products: Product[];
  pagination: ProductPagination;
  apiError: string | null;
  filters: ProductFilters;
  facets: ProductFilterFacets | null;
  filterError: string | null;
}

const DEFAULT_PAGINATION: ProductPagination = {
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
};

export async function loader({ request }: Route.LoaderArgs): Promise<ShopLoaderData> {
  const url = new URL(request.url);
  const { q, sort } = parseProductCatalogSearchQuery(url.searchParams);
  const filters = parseProductFilters(url.searchParams);
  const page = parsePositivePageParam(url.searchParams.get("page"));
  const limit = 20;

  const [result, facetsResult] = await Promise.all([
    fetchProducts({ page, limit, q, sort, filters }),
    fetchProductFilterFacets(filters, q),
  ]);
  const facets = facetsResult.ok ? facetsResult.facets : null;
  const filterError = facetsResult.ok ? null : facetsResult.error;

  if (!result.ok) {
    return {
      products: [],
      pagination: { ...DEFAULT_PAGINATION, page, limit },
      apiError: result.error,
      filters,
      facets,
      filterError,
    };
  }

  return {
    products: result.products,
    pagination: result.pagination,
    apiError: null,
    filters,
    facets,
    filterError,
  };
}

export function meta(_args: Route.MetaArgs) {
  return buildSeoMeta({
    title: "Shop | Pillow",
    description:
      "Browse Pillow's Bedsheets, Pillows, and Pillow Covers categories.",
    path: "/shop",
  });
}

function buildPageHref(searchParams: URLSearchParams, targetPage: number): string {
  const next = new URLSearchParams(searchParams);
  if (targetPage <= 1) {
    next.delete("page");
  } else {
    next.set("page", String(targetPage));
  }
  const query = next.toString();
  return query ? `/shop?${query}` : "/shop";
}

interface ActiveFilterChip {
  key: keyof ProductFilters;
  value?: string;
  label: string;
}

function getActiveFilterChips(
  filters: ProductFilters,
): ActiveFilterChip[] {
  const categoryLabels = new Map(
    categories.map(({ slug, name }) => [slug, name]),
  );
  const chips: ActiveFilterChip[] = [
    ...filters.categories.map((value) => ({
      key: "categories" as const,
      value,
      label: categoryLabels.get(value) ?? value,
    })),
    ...filters.colors.map((value) => ({
      key: "colors" as const,
      value,
      label: value,
    })),
    ...filters.sizes.map((value) => ({
      key: "sizes" as const,
      value,
      label: value,
    })),
    ...filters.sleeperPositions.map((value) => ({
      key: "sleeperPositions" as const,
      value,
      label: value,
    })),
    ...filters.lofts.map((value) => ({
      key: "lofts" as const,
      value,
      label: value,
    })),
    ...filters.materials.map((value) => ({
      key: "materials" as const,
      value,
      label: value,
    })),
  ];

  if (
    filters.minPriceMinor !== undefined &&
    filters.currency !== undefined
  ) {
    chips.push({
      key: "minPriceMinor",
      label: `From ${formatMoney({
        amountMinor: filters.minPriceMinor,
        currency: filters.currency,
      })}`,
    });
  }
  if (
    filters.maxPriceMinor !== undefined &&
    filters.currency !== undefined
  ) {
    chips.push({
      key: "maxPriceMinor",
      label: `To ${formatMoney({
        amountMinor: filters.maxPriceMinor,
        currency: filters.currency,
      })}`,
    });
  }

  return chips;
}

export default function Shop({
  loaderData,
}: {
  loaderData?: ShopLoaderData;
}) {
  const {
    products,
    pagination,
    apiError,
    filters,
    facets,
    filterError,
  } =
    loaderData ?? {
      products: [],
      pagination: DEFAULT_PAGINATION,
      apiError: null,
      filters: emptyProductFilters,
      facets: emptyProductFilterFacets,
      filterError: null,
    };
  const navigation = useNavigation();
  const isLoading = navigation.state === "loading";
  const [searchParams, setSearchParams] = useSearchParams();
  const catalogQuery = parseProductCatalogSearchQuery(searchParams);
  const [searchText, setSearchText] = useState(catalogQuery.q ?? "");
  const catalogProducts = queryProductCatalogFromSearchParams(
    products,
    searchParams,
  );

  useEffect(() => {
    setSearchText(catalogQuery.q ?? "");
  }, [catalogQuery.q]);

  function updateCatalogQuery(updates: Partial<ProductCatalogSearchQuery>) {
    const currentQuery = parseProductCatalogSearchQuery(searchParams);
    const nextSearchParams = serializeProductCatalogSearchQuery(
      searchParams,
      { ...currentQuery, ...updates },
    );
    nextSearchParams.delete("page");

    if (nextSearchParams.toString() === searchParams.toString()) {
      return;
    }

    setSearchParams(nextSearchParams, {
      preventScrollReset: true,
      replace: true,
    });
  }

  function updateFilters(nextFilters: ProductFilters) {
    const nextSearchParams = serializeProductFilters(searchParams, nextFilters);
    if (nextSearchParams.toString() === searchParams.toString()) return;

    setSearchParams(nextSearchParams, { preventScrollReset: true });
  }

  function removeFilterChip(chip: ActiveFilterChip) {
    if (chip.key === "minPriceMinor") {
      updateFilters({
        ...filters,
        minPriceMinor: undefined,
        ...(filters.maxPriceMinor === undefined
          ? { currency: undefined }
          : {}),
      });
      return;
    }
    if (chip.key === "maxPriceMinor") {
      updateFilters({
        ...filters,
        maxPriceMinor: undefined,
        ...(filters.minPriceMinor === undefined
          ? { currency: undefined }
          : {}),
      });
      return;
    }

    if (!chip.value) return;
    const next = { ...filters };
    const group = next[chip.key];
    if (!Array.isArray(group)) return;
    Object.assign(next, {
      [chip.key]: group.filter((value) => value !== chip.value),
    });
    updateFilters(next);
  }

  function resetFilters() {
    updateFilters(clearProductFilters());
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = normalizeSearchText(searchText);

    setSearchText(query ?? "");
    updateCatalogQuery({ q: query });
  }

  function handleSearchChange(value: string) {
    setSearchText(value);
    updateCatalogQuery({ q: normalizeSearchText(value) });
  }

  function handleClearSearch() {
    setSearchText("");
    updateCatalogQuery({ q: undefined });
  }

  function handleSortChange(value: string) {
    const sort =
      value === "name-asc" || value === "name-desc" ? value : undefined;

    updateCatalogQuery({
      q: normalizeSearchText(searchText),
      sort,
    });
  }

  const activeFilterChips = getActiveFilterChips(filters);

  return (
    <main className="catalogue-page">
      <section className="catalogue-section" aria-labelledby="shop-title">
        <div className="catalogue-container">
          <header className="shop-page__intro">
            <p className="catalogue-eyebrow">Pillow Collection</p>
            <h1 id="shop-title">Shop Home Textiles</h1>
            <p className="shop-page__subtitle">
              Explore bedsheets, sleeping pillows, and pillow covers crafted in
              warm, understated neutrals.
            </p>
          </header>

          <ul className="category-grid" aria-label="Shop by category">
            {categories.map((category, index) => (
              <li key={category.slug}>
                <CategoryCard category={category} index={index} />
              </li>
            ))}
          </ul>

          <section
            className="shop-page__catalog"
            aria-labelledby="shop-products-title"
            aria-busy={isLoading}
          >
            <div className="shop-page__catalog-layout">
              <ShopFilterSidebar
                filters={filters}
                facets={facets}
                onChange={updateFilters}
                onReset={resetFilters}
              />
              <div className="shop-page__catalog-main">
                <div className="shop-page__catalog-top">
              <div className="shop-page__catalog-heading">
                <p className="catalogue-eyebrow">Catalog</p>
                <div className="shop-page__heading-row">
                  <h2 id="shop-products-title">All Products</h2>
                  {!apiError && pagination.total > 0 && (
                    <p className="shop-page__count">
                      {`Showing ${catalogProducts.length} of ${pagination.total} verified ${pagination.total === 1 ? "product" : "products"}`}
                    </p>
                  )}
                </div>
              </div>

              <nav
                className="shop-page__category-pills"
                aria-label="Filter by category"
              >
                <Link
                  to="/shop"
                  className="shop-page__filter-pill"
                  data-active={filters.categories.length === 0}
                >
                  All
                </Link>
                {categories.map((category) => (
                  <Link
                    key={category.slug}
                    to={`/shop/${category.slug}`}
                    className="shop-page__filter-pill"
                    data-active={filters.categories.includes(category.slug)}
                  >
                    {category.name}
                  </Link>
                ))}
              </nav>
                </div>

                <div className="shop-page__controls">
              <form
                className="shop-page__search"
                onSubmit={handleSearchSubmit}
                role="search"
                aria-label="Product catalog"
              >
                <Input
                  id="shop-search"
                  label="Search products"
                  type="search"
                  name="q"
                  autoComplete="off"
                  placeholder="Name or description"
                  value={searchText}
                  onChange={(event) =>
                    handleSearchChange(event.currentTarget.value)
                  }
                />
                {searchText && (
                  <Button
                    type="button"
                    variant="outline"
                    className="shop-page__clear-button"
                    onClick={handleClearSearch}
                  >
                    Clear
                  </Button>
                )}
                <Button
                  className="shop-page__search-button"
                  type="submit"
                  variant="outline"
                >
                  Search
                </Button>
              </form>

              <Select
                id="shop-sort"
                className="shop-page__sort"
                label="Sort by"
                name="sort"
                value={catalogQuery.sort ?? ""}
                onChange={(event) =>
                  handleSortChange(event.currentTarget.value)
                }
                options={[
                  { value: "", label: "Relevance" },
                  { value: "name-asc", label: "Name: A to Z" },
                  { value: "name-desc", label: "Name: Z to A" },
                ]}
              />
                </div>

                {activeFilterChips.length > 0 && (
                  <div
                    className="shop-page__active-filters"
                    role="group"
                    aria-label="Active filters"
                  >
                    {activeFilterChips.map((chip) => (
                      <button
                        key={`${chip.key}-${chip.value ?? chip.label}`}
                        type="button"
                        className="shop-page__active-filter"
                        aria-label={`Remove ${chip.label} filter`}
                        onClick={() => removeFilterChip(chip)}
                      >
                        <span>{chip.label}</span>
                        <span aria-hidden="true">&times;</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      className="shop-page__clear-filters"
                      onClick={resetFilters}
                    >
                      Clear All
                    </button>
                  </div>
                )}

            {isLoading && (
              <p className="catalogue-status" role="status" aria-live="polite">
                Loading products…
              </p>
            )}

            {apiError && (
              <div className="shop-page__empty" role="alert">
                <h3>Catalog unavailable</h3>
                <p>{apiError}</p>
              </div>
            )}
                {filterError && (
                  <p className="catalogue-status" role="alert">
                    {filterError}
                  </p>
                )}

            {!apiError && catalogProducts.length === 0 && (
              <div
                className="shop-page__empty"
                role="status"
                aria-live="polite"
              >
                <h3>
                  {catalogQuery.q
                    ? "No products match your search"
                    : activeFilterChips.length > 0
                      ? "No products match these filters"
                      : "No active products to display"}
                </h3>
                <p>
                  {catalogQuery.q
                    ? "Try a different search term."
                    : activeFilterChips.length > 0
                      ? "Try removing one or more active filters."
                      : "There are no active product listings in the catalog."}
                </p>
                {catalogQuery.q && (
                  <div className="shop-page__empty-actions">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleClearSearch}
                    >
                      Clear search
                    </Button>
                  </div>
                )}
              </div>
            )}

            {catalogProducts.length > 0 && (
              <ul className="shop-page__product-grid" aria-label="Products">
                {catalogProducts.map((product) => {
                  const image = product.images?.[0];
                  const imageProps = image
                    ? { image: image.url, imageAlt: image.altText }
                    : {};
                  const displayPrice =
                    product.salePrice ?? product.price;
                  const regularPrice =
                    product.salePrice && product.price
                      ? formatMoney(product.price)
                      : undefined;

                  return (
                    <li key={product.id} data-product-source="api">
                      <ProductCard
                        name={product.name}
                        to={`/products/${product.slug}`}
                        category={
                          getCategoryBySlug(product.category.slug)?.name
                        }
                        price={
                          displayPrice ? formatMoney(displayPrice) : undefined
                        }
                        regularPrice={regularPrice}
                        badge={
                          product.detailsStatus === "coming-soon"
                            ? "Details coming soon"
                            : product.salePrice
                              ? "Sale"
                              : undefined
                        }
                        {...imageProps}
                      />
                    </li>
                  );
                })}
              </ul>
            )}

            {!apiError && pagination.totalPages > 1 && (
              <nav
                className="catalogue-pagination"
                aria-label="Product pages"
              >
                {pagination.page > 1 ? (
                  <Link
                    to={buildPageHref(searchParams, pagination.page - 1)}
                    className="catalogue-pagination__link"
                  >
                    Previous
                  </Link>
                ) : (
                  <span
                    className="catalogue-pagination__link catalogue-pagination__link--disabled"
                    aria-disabled="true"
                  >
                    Previous
                  </span>
                )}

                <span className="catalogue-pagination__status">
                  {`Page ${pagination.page} of ${pagination.totalPages}`}
                </span>

                {pagination.page < pagination.totalPages ? (
                  <Link
                    to={buildPageHref(searchParams, pagination.page + 1)}
                    className="catalogue-pagination__link"
                  >
                    Next
                  </Link>
                ) : (
                  <span
                    className="catalogue-pagination__link catalogue-pagination__link--disabled"
                    aria-disabled="true"
                  >
                    Next
                  </span>
                )}
              </nav>
            )}
              </div>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
