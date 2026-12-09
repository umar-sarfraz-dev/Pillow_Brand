import { Link } from "./ui";
import type { Category } from "../data/categories";
import "./category-card.css";

export interface CategoryCardProps {
  category: Category;
  index: number;
}

export function CategoryCard({ category, index }: CategoryCardProps) {
  return (
    <Link
      to={`/shop/${category.slug}`}
      className="category-card__link"
    >
      <article className="category-card">
        <img
          className="category-card__image"
          src={category.image}
          alt={category.imageAlt}
          width={1152}
          height={864}
          loading="lazy"
          decoding="async"
        />
        <span className="category-card__index" aria-hidden="true">
          {String(index + 1).padStart(2, "0")}
        </span>
        <h3 className="category-card__name">{category.name}</h3>
      </article>
    </Link>
  );
}
