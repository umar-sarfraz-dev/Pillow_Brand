import type { Route } from "./+types/home";
import { ProductCard, type ProductCardProps } from "../components";
import { Link } from "../components/ui";
import "./home.css";

const categories = [
  {
    name: "Bedsheets",
    image: "/images/optimized/bedsheets-lifestyle.webp",
    imageAlt: "Neutral bedsheets arranged across a bed.",
  },
  {
    name: "Pillows",
    image: "/images/optimized/pillows-lifestyle.webp",
    imageAlt: "Neutral pillows arranged on a bed.",
  },
  {
    name: "Pillow Covers",
    image: "/images/optimized/pillow-covers-lifestyle.webp",
    imageAlt: "A collection of neutral pillow covers arranged on a bed.",
  },
];
const featuredProducts: ProductCardProps[] = [];

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "Pillow | Home & Living" },
    {
      name: "description",
      content: "Explore Pillow, a premium home-textile and living store.",
    },
  ];
}

export default function Home() {
  return (
    <main className="home-page">
      <section className="home-hero" aria-labelledby="home-hero-title">
        <div className="home-container home-hero__inner">
          <div className="home-hero__copy">
            <p className="home-eyebrow">Pillow · Home &amp; Living</p>
            <h1 id="home-hero-title">A softer feeling of home.</h1>
            <p className="home-hero__message">
              Home textiles for the everyday spaces you call your own.
            </p>
            <Link to="/#categories" className="pillow-link--button">
              Explore categories
            </Link>
          </div>
          <div className="home-hero__art">
            <img
              className="home-hero__image"
              src="/images/optimized/main-bedroom-hero.webp"
              alt="A softly lit bedroom with neutral bedding and pillows."
              width={1344}
              height={756}
              loading="eager"
              fetchPriority="high"
              decoding="async"
            />
          </div>
        </div>
      </section>

      <section
        className="home-section home-categories"
        id="categories"
        aria-labelledby="categories-title"
      >
        <div className="home-container">
          <p className="home-eyebrow">Explore</p>
          <h2 id="categories-title">Made for everyday spaces</h2>
          <ul className="home-category-grid">
            {categories.map((category, index) => (
              <li key={category.name}>
                <article className="home-category-card">
                  <img
                    className="home-category-card__image"
                    src={category.image}
                    alt={category.imageAlt}
                    width={1152}
                    height={864}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="home-category-card__index" aria-hidden="true">
                    0{index + 1}
                  </span>
                  <h3>{category.name}</h3>
                </article>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section
        className="home-section home-featured"
        id="products"
        aria-labelledby="featured-title"
      >
        <div className="home-container">
          <p className="home-eyebrow">Pillow selection</p>
          <h2 id="featured-title">Featured products</h2>
          {featuredProducts.length > 0 ? (
            <div className="home-product-grid">
              {featuredProducts.map((product) => (
                <ProductCard key={product.name} {...product} />
              ))}
            </div>
          ) : (
            <div className="home-featured__empty">
              <p>Explore Pillow&apos;s home-textile categories.</p>
              <Link to="/#categories" className="pillow-link--button">
                Browse categories
              </Link>
            </div>
          )}
        </div>
      </section>

      <section
        className="home-section home-introduction"
        id="about"
        aria-labelledby="introduction-title"
      >
        <div className="home-container home-introduction__inner">
          <p className="home-eyebrow">About Pillow</p>
          <h2 id="introduction-title">Considered home textiles, simply presented.</h2>
          <p>
            Pillow is a premium home-textile and living store, bringing together
            categories for the spaces you live in every day.
          </p>
        </div>
      </section>
    </main>
  );
}
