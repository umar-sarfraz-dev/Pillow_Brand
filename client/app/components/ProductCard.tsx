import { Link } from "./ui";
import { TiltCard } from "./motion";

export interface ProductCardDetails {
  name: string;
  to?: string;
  category?: string;
  price?: string;
  regularPrice?: string;
  badge?: string;
}

export type ProductCardProps = ProductCardDetails &
  (
    | { image: string; imageAlt: string }
    | { image?: undefined; imageAlt?: never }
  );

export function ProductCard({
  name,
  to,
  image,
  imageAlt,
  category,
  price,
  regularPrice,
  badge,
}: ProductCardProps) {
  const mediaContent = image ? (
    <img
      className="product-card__image"
      src={image}
      alt={imageAlt ?? ""}
      loading="lazy"
      decoding="async"
    />
  ) : (
    <div
      className="product-card__placeholder"
      role="img"
      aria-label={`Image of ${name} is not available`}
    >
      <span aria-hidden="true">Image unavailable</span>
    </div>
  );

  return (
    <TiltCard maxTilt={4.5}>
      <article className="product-card">
      <div className="product-card__media">
        {to ? (
          <Link
            to={to}
            className="product-card__media-link"
            tabIndex={-1}
            aria-hidden="true"
          >
            {mediaContent}
          </Link>
        ) : (
          mediaContent
        )}
        {badge && <span className="product-card__badge">{badge}</span>}
      </div>

      <div className="product-card__details">
        {category && <p className="product-card__category">{category}</p>}
        <h3 className="product-card__name">
          {to ? (
            <Link to={to} className="product-card__link">
              {name}
            </Link>
          ) : (
            name
          )}
        </h3>
        {(price || regularPrice) && (
          <div className="product-card__price-row">
            {price && <p className="product-card__price">{price}</p>}
            {regularPrice && (
              <p className="product-card__price--regular">{regularPrice}</p>
            )}
          </div>
        )}
      </div>
      </article>
    </TiltCard>
  );
}
