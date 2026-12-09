import type { Route } from "./+types/category";
import { Link } from "../components/ui";
import { getCategoryBySlug } from "../data/categories";
import "./catalogue.css";

export function loader({ params }: Route.LoaderArgs) {
  const category = getCategoryBySlug(params.categorySlug);

  if (!category) {
    throw new Response("Category not found", { status: 404 });
  }

  return { category };
}

export function meta({ loaderData }: Route.MetaArgs) {
  const categoryName = loaderData?.category.name;

  return [
    { title: categoryName ? `${categoryName} | Pillow` : "Category not found | Pillow" },
    {
      name: "description",
      content: categoryName
        ? `Browse the ${categoryName} category at Pillow.`
        : "The requested category was not found.",
    },
  ];
}

export default function CategoryPage({ loaderData }: Route.ComponentProps) {
  const { category } = loaderData;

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
        <section
          className="category-page__empty"
          aria-labelledby="category-empty-title"
        >
          <h2 id="category-empty-title">No products to display</h2>
          <p>There are no product listings in this category.</p>
        </section>
      </div>
    </main>
  );
}
