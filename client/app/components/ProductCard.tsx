export interface ProductCardDetails {
  name: string;
  category?: string;
  price?: string;
  badge?: string;
}

export type ProductCardProps = ProductCardDetails &
  (
    | { image: string; imageAlt: string }
    | { image?: undefined; imageAlt?: never }
  );

export function ProductCard({
  name,
  image,
  imageAlt,
  category,
  price,
  badge,
}: ProductCardProps) {
  return (
    <article className="product-card">
      <div className="product-card__media">
        {image ? (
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
        )}
        {badge && <span className="product-card__badge">{badge}</span>}
      </div>

      <div className="product-card__details">
        {category && <p className="product-card__category">{category}</p>}
        <h3 className="product-card__name">{name}</h3>
        {price && <p className="product-card__price">{price}</p>}
      </div>
    </article>
  );
}
