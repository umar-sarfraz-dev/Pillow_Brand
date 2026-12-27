import type { Route } from "./+types/category";
import { useNavigation } from "react-router";
import { ProductCard } from "../components";
import { Link } from "../components/ui";
import { getCategoryBySlug, type Category } from "../data/categories";
import {
  fetchProducts,
  parsePositivePageParam,
  type ProductPagination,
} from "../services/product-api.server";
import type { Product } from "../types/product";
import { formatMoney } from "../utils/format-money";
import { buildSeoMeta } from "../utils/seo";
import "./catalogue.css";

export interface CategoryLoaderData {
  category: Category;
  products: Product[];
  pagination: ProductPagination;
  apiError: string | null;
}

export async function loader({
  params,
  request,
}: Route.LoaderArgs): Promise<CategoryLoaderData> {
  const category = getCategoryBySlug(params.categorySlug);

  if (!category) {
    throw new Response("Category not found", { status: 404 });
  }

  const url = new URL(request.url);
  const page = parsePositivePageParam(url.searchParams.get("page"));
  const limit = 20;

  const result = await fetchProducts({
    category: category.slug,
    page,
    limit,
  });

  if (!result.ok) {
    return {
      category,
      products: [],
      pagination: { page, limit, total: 0, totalPages: 0 },
      apiError: result.error,
    };
  }

  return {
    category,
    products: result.products,
    pagination: result.pagination,
    apiError: null,
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  const category = loaderData?.category;

  return buildSeoMeta({
    title: category?.name ? `${category.name} | Pillow` : "Category not found | Pillow",
    description: category?.name
      ? `Browse the ${category.name} category at Pillow.`
      : "The requested category was not found.",
    path: category?.slug ? `/shop/${category.slug}` : "/shop",
    image: category?.image,
  });
}

function buildCategoryPageHref(slug: string, page: number): string {
  return page <= 1 ? `/shop/${slug}` : `/shop/${slug}?page=${page}`;
}

export default function CategoryPage({
  loaderData,
}: {
  loaderData: CategoryLoaderData;
}) {
  const { category, products, pagination, apiError } = loaderData;
  const navigation = useNavigation();
  const isLoading = navigation.state === "loading";

  return (
    <main className="catalogue-page category-page">
      <div className="catalogue-container">
        <Link to="/shop" className="category-page__back">
          Back to Shop
        </Link>
        <section
          className="category-page__hero"
          aria-labelledby="category-title"
        >
          <div>
            <p className="catalogue-eyebrow">Category</p>
            <h1 id="category-title">{category.name}</h1>
          </div>
          <img
            className="category-page__image"
            src={category.image}
            alt={category.imageAlt}
            width={1152}
            height={864}
            fetchPriority="high"
            decoding="async"
          />
        </section>

        {isLoading && (
          <p className="catalogue-status" role="status" aria-live="polite">
            Loading products…
          </p>
        )}

        {apiError ? (
          <section className="category-page__empty" role="alert">
            <h2>Catalog unavailable</h2>
            <p>{apiError}</p>
          </section>
        ) : products.length > 0 ? (
          <section aria-labelledby="category-products-heading">
            <h2 id="category-products-heading" className="sr-only">
              {category.name} products
            </h2>
            <ul className="shop-page__product-grid" aria-label="Products">
              {products.map((product) => {
                const image = product.images?.[0];
                const imageProps = image
                  ? { image: image.url, imageAlt: image.altText }
                  : {};
                const displayPrice = product.salePrice ?? product.price;

                return (
                  <li key={product.id}>
                    <ProductCard
                      name={product.name}
                      to={`/products/${product.slug}`}
                      category={category.name}
                      price={
                        displayPrice ? formatMoney(displayPrice) : undefined
                      }
                      badge={product.salePrice ? "Sale" : undefined}
                      {...imageProps}
                    />
                  </li>
                );
              })}
            </ul>

            {pagination.totalPages > 1 && (
              <nav className="catalogue-pagination" aria-label="Product pages">
                {pagination.page > 1 ? (
                  <Link
                    to={buildCategoryPageHref(
                      category.slug,
                      pagination.page - 1,
                    )}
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
                    to={buildCategoryPageHref(
                      category.slug,
                      pagination.page + 1,
                    )}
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
          </section>
        ) : (
          <section
            className="category-page__empty"
            aria-labelledby="category-empty-title"
          >
            <h2 id="category-empty-title">No products to display</h2>
            <p>There are no product listings in this category.</p>
          </section>
        )}
      </div>
    </main>
  );
}
