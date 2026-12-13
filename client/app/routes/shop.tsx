import { useEffect, useState, type FormEvent } from "react";
import type { Route } from "./+types/shop";
import { useSearchParams } from "react-router";
import { CategoryCard, ProductCard } from "../components";
import { Button, Input, Select } from "../components/ui";
import { categories, getCategoryBySlug } from "../data/categories";
import { products } from "../data/products";
import {
  parseProductCatalogSearchQuery,
  queryProductCatalogFromSearchParams,
  serializeProductCatalogSearchQuery,
  type ProductCatalogSearchQuery,
} from "../utils/product-catalog-url-state";
import { normalizeSearchText } from "../utils/search-query";
import "./catalogue.css";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "Shop | Pillow" },
    {
      name: "description",
      content:
        "Browse Pillow's Bedsheets, Pillows, and Pillow Covers categories.",
    },
  ];
}

export default function Shop() {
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

    if (nextSearchParams.toString() === searchParams.toString()) {
      return;
    }

    setSearchParams(nextSearchParams, {
      preventScrollReset: true,
      replace: true,
    });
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

  function handleSortChange(value: string) {
    const sort =
      value === "name-asc" || value === "name-desc" ? value : undefined;

    updateCatalogQuery({
      q: normalizeSearchText(searchText),
      sort,
    });
  }

  return (
    <main className="catalogue-page">
      <section className="catalogue-section" aria-labelledby="shop-title">
        <div className="catalogue-container">
          <div className="shop-page__intro">
            <p className="catalogue-eyebrow">Explore</p>
            <h1 id="shop-title">Shop</h1>
            <p>Browse by category.</p>
          </div>
          <ul className="category-grid">
            {categories.map((category, index) => (
              <li key={category.slug}>
                <CategoryCard category={category} index={index} />
              </li>
            ))}
          </ul>

          <section
            className="shop-page__catalog"
            aria-labelledby="shop-products-title"
          >
            <div className="shop-page__catalog-heading">
              <p className="catalogue-eyebrow">Catalog</p>
              <h2 id="shop-products-title">Products</h2>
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

            {catalogProducts.length > 0 ? (
              <ul className="shop-page__product-grid" aria-label="Products">
                {catalogProducts.map((product) => {
                  const image = product.images?.[0];
                  const imageProps = image
                    ? { image: image.url, imageAlt: image.altText }
                    : {};

                  return (
                    <li key={product.id}>
                      <ProductCard
                        name={product.name}
                        category={getCategoryBySlug(product.category.slug)?.name}
                        {...imageProps}
                      />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div
                className="shop-page__empty"
                role="status"
                aria-live="polite"
              >
                <h3>
                  {catalogQuery.q
                    ? "No products match your search"
                    : products.length === 0
                      ? "No products to display"
                      : "No active products to display"}
                </h3>
                <p>
                  {catalogQuery.q
                    ? "Try a different search term."
                    : products.length === 0
                      ? "There are no product listings in the catalog."
                      : "There are no active product listings in the catalog."}
                </p>
              </div>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}
