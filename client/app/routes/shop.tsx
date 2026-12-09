import type { Route } from "./+types/shop";
import { CategoryCard } from "../components";
import { categories } from "../data/categories";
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
        </div>
      </section>
    </main>
  );
}
