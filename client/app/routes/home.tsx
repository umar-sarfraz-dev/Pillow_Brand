import { useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useNavigate } from "react-router";
import type { Route } from "./+types/home";
import { HeroPillowStage } from "../components/HeroPillowStage";
import { HeroDepthStage, RevealMask } from "../components/motion";
import { Button, Link } from "../components/ui";
import { categories } from "../data/categories";
import { fetchProducts } from "../services/product-api.server";
import type { Product } from "../types/product";
import { useCart } from "../utils/cart";
import { formatMoney } from "../utils/format-money";
import { buildSeoMeta } from "../utils/seo";
import { useScrollReveal } from "../utils/use-scroll-reveal";
import "./home.css";

export interface HomeLoaderData {
  featuredProducts: Product[];
}

export async function loader(): Promise<HomeLoaderData> {
  const result = await fetchProducts({ page: 1, limit: 4 });
  if (!result.ok) {
    return { featuredProducts: [] };
  }

  return {
    featuredProducts: result.products.filter(
      (product) => product.status === "active",
    ),
  };
}

export function meta(_args: Route.MetaArgs) {
  return buildSeoMeta({
    title: "Pillow | Premium Home & Living",
    description:
      "Explore Pillow, a premium home-textile and living store in Pakistan for bedsheets, pillows, and pillow covers.",
    path: "/",
  });
}

function revealDelay(ms: number): CSSProperties {
  return { "--reveal-delay": `${ms}ms` } as CSSProperties;
}

const essentialShowcase = [
  {
    slug: "pillows" as const,
    title: "Sleeping Pillows",
    badge: "Award Winning",
    image: "/images/optimized/pillows-lifestyle.webp",
    imageAlt: "Plush neutral sleeping pillows arranged on a bed.",
    to: "/shop/pillows",
  },
  {
    slug: "pillow-covers" as const,
    title: "Pillow Covers",
    badge: "Organic Linen",
    image: "/images/optimized/pillow-covers-lifestyle.webp",
    imageAlt: "Tailored natural linen pillow covers layered on bedding.",
    to: "/shop/pillow-covers",
  },
  {
    slug: "bedsheets" as const,
    title: "Bedding Sets",
    badge: "Best Seller",
    image: "/images/optimized/bedsheets-lifestyle.webp",
    imageAlt: "Breathable neutral bedsheets and bedding sets.",
    to: "/shop/bedsheets",
  },
];

const whyPillowFeatures = [
  {
    id: "loft",
    pillLabel: "Sleep Quality",
    title: "Cloud-Soft Loft",
    description: "100% natural organic cotton-linen casing",
    dotClass: "why-pillow__hotspot--loft",
  },
  {
    id: "support",
    pillLabel: "Organic",
    title: "Contoured Neck Support",
    description: "Orthopedic alignment for deeper rest",
    dotClass: "why-pillow__hotspot--support",
  },
  {
    id: "airflow",
    pillLabel: "Breathable",
    title: "Thermoregulating Airflow",
    description: "Breathable, zero heat retention",
    dotClass: "why-pillow__hotspot--airflow",
  },
  {
    id: "core",
    pillLabel: "Easy Care",
    title: "Hypoallergenic Core",
    description: "Dust mite & allergen resistant",
    dotClass: "why-pillow__hotspot--core",
  },
] as const;

const customerStories = [
  {
    id: "story-maya",
    reviewer: "Maya R.",
    shortQuote: "Woke up without neck stiffness for the first time in years.",
    reviewText:
      "The loft feels plush right away but keeps my neck supported through the night. Worth every penny.",
    image: "/images/optimized/premium-bedroom-lifestyle.webp",
    imageAlt: "Bedroom dressed with layered neutral pillows.",
    duration: "0:42",
  },
  {
    id: "story-daniel",
    reviewer: "Daniel K.",
    shortQuote: "Cool, breathable linen that stays comfortable all night.",
    reviewText:
      "Switched both guest and primary bedrooms to Pillow. The organic cotton-linen cover feels noticeably softer after every wash.",
    image: "/images/optimized/pillows-lifestyle.webp",
    imageAlt: "Neutral sleeping pillows arranged on a minimalist bed.",
    duration: "0:36",
  },
  {
    id: "story-elena",
    reviewer: "Elena T.",
    shortQuote: "Feels like sinking into a quiet hotel bed every evening.",
    reviewText:
      "Ordered the Standard Sleep Pillow with the cashmere cover and ended up buying a second set for our bedroom.",
    image: "/images/optimized/warm-minimalist-bedroom-with-sunlit-textures-1.webp",
    imageAlt: "Sunlit minimalist bedroom with warm neutral bedding.",
    duration: "0:51",
  },
] as const;

function WhyFeatureIcon({ id }: { id: (typeof whyPillowFeatures)[number]["id"] }) {
  if (id === "loft") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
      </svg>
    );
  }
  if (id === "support") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
      </svg>
    );
  }
  if (id === "airflow") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v3M5.6 5.6l2.1 2.1M3 12h3M18.4 5.6l-2.1 2.1M21 12h-3" />
      <circle cx="12" cy="14" r="5" />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5L2.6 9.3l6.5-.9L12 2.5z" />
    </svg>
  );
}

export default function Home({
  loaderData,
}: {
  loaderData?: HomeLoaderData;
}) {
  const featuredProducts = loaderData?.featuredProducts ?? [];
  const purchasableFeatured = featuredProducts.filter(
    (product) =>
      product.detailsStatus === "complete" &&
      Boolean(product.salePrice ?? product.price),
  );
  const navigate = useNavigate();
  const { addItem, isAdmin } = useCart();
  const mainRef = useRef<HTMLElement>(null);
  const essentialsTrackRef = useRef<HTMLUListElement>(null);
  const [activeEssentialIndex, setActiveEssentialIndex] = useState(0);
  const [activeWhyId, setActiveWhyId] = useState<
    (typeof whyPillowFeatures)[number]["id"]
  >("loft");
  const [selectedBundleIds, setSelectedBundleIds] = useState<string[]>(() =>
    purchasableFeatured.slice(0, 3).map((item) => item.slug),
  );
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [quickAddedSlug, setQuickAddedSlug] = useState<string | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterStatus, setNewsletterStatus] = useState<
    "idle" | "invalid" | "preview"
  >("idle");

  useScrollReveal(mainRef);

  function cycleEssential(delta: number) {
    const nextIndex =
      (activeEssentialIndex + delta + essentialShowcase.length) %
      essentialShowcase.length;
    setActiveEssentialIndex(nextIndex);

    const track = essentialsTrackRef.current;
    if (track) {
      const card = track.children[nextIndex] as HTMLElement | undefined;
      card?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }

  function handleQuickAdd(slug: string) {
    const match = purchasableFeatured.find(
      (product) => product.category.slug === slug,
    );
    const activeMoney = match ? (match.salePrice ?? match.price) : undefined;
    if (!match || !activeMoney) {
      navigate(`/shop/${slug}`);
      return;
    }
    addItem({
      slug: match.slug,
      name: match.name,
      ...(match.images?.[0]?.url ? { imageUrl: match.images[0].url } : {}),
      unitPriceMinor: activeMoney.amountMinor,
      currency: activeMoney.currency,
      quantity: 1,
    });
    setQuickAddedSlug(slug);
    window.setTimeout(() => {
      setQuickAddedSlug((current) => (current === slug ? null : current));
    }, 1600);
  }

  function toggleBundleItem(slug: string) {
    setSelectedBundleIds((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
  }

  const bundlePool = purchasableFeatured.slice(0, 3);
  const selectedBundleItems = bundlePool.filter((item) =>
    selectedBundleIds.includes(item.slug),
  );
  const bundleOriginalTotalMinor = selectedBundleItems.reduce(
    (sum, item) => sum + ((item.salePrice ?? item.price)?.amountMinor ?? 0),
    0,
  );
  const bundleCurrency =
    selectedBundleItems[0]?.salePrice?.currency ??
    selectedBundleItems[0]?.price?.currency ??
    "PKR";

  function handleBundleCheckout() {
    for (const item of selectedBundleItems) {
      const money = item.salePrice ?? item.price;
      if (!money) continue;
      addItem({
        slug: item.slug,
        name: item.name,
        ...(item.images?.[0]?.url ? { imageUrl: item.images[0].url } : {}),
        unitPriceMinor: money.amountMinor,
        currency: money.currency,
        quantity: 1,
      });
    }
    navigate("/cart");
  }
  const activeStory =
    customerStories.find((story) => story.id === activeStoryId) ?? null;

  function handleNewsletterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = newsletterEmail.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setNewsletterStatus("invalid");
      return;
    }
    setNewsletterStatus("preview");
    setNewsletterEmail("");
  }

  return (
    <main className="home-page" ref={mainRef}>
      {/* Split-Screen Interactive & Animated Hero */}
      <section className="home-hero" aria-labelledby="home-hero-title">
        <div className="home-hero__glow" aria-hidden="true" />
        <div className="home-container home-hero__inner">
          <RevealMask className="home-hero__copy" y={18}>
            <p className="home-eyebrow home-hero__eyebrow">
              Pillow &middot; Home &amp; Living
            </p>

            <h1 id="home-hero-title">A softer feeling of home.</h1>

            <p className="home-hero__message">
              Considered bedsheets, pillows, and pillow covers designed for
              quiet, everyday spaces.
            </p>

            <div className="home-hero__actions">
              <Link
                to="/shop"
                className="pillow-link--button home-hero__cta-primary"
              >
                Shop Collection &rarr;
              </Link>
              <Link
                to="/#categories"
                className="pillow-link--button home-hero__cta-secondary"
              >
                Explore Categories
              </Link>
            </div>
          </RevealMask>

          <HeroDepthStage className="home-hero__art">
            <HeroPillowStage />
          </HeroDepthStage>
        </div>

        {/* Two-Tone Organic Bottom Wave Transition */}
        <div className="home-hero__wave-wrap">
          <svg
            className="home-hero__wave"
            viewBox="0 0 1440 124"
            fill="none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0 54C260 6 560 14 880 56C1120 86 1300 80 1440 44V124H0V54Z"
              fill="#EAE0D5"
            />
            <path
              d="M0 54C260 6 560 14 880 56C1120 86 1300 80 1440 44"
              stroke="#C6B49E"
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
            <path
              d="M0 70C260 22 560 30 880 72C1120 102 1300 96 1440 60V124H0V70Z"
              fill="#FAF7F2"
            />
          </svg>
        </div>
      </section>

      {/* D. Pillow Essentials Horizontal Showcase Carousel */}
      <section
        className="home-section home-essentials"
        id="categories"
        aria-labelledby="categories-title"
      >
        <div className="home-container">
          <div className="home-essentials__header" data-reveal="up">
            <div>
              <p className="home-eyebrow">OUR ESSENTIALS</p>
              <h2 id="categories-title">
                Crafted for Every Type of Sleeper
              </h2>
            </div>

            <div
              className="home-hero__crest-controls"
              aria-label="Carousel navigation"
            >
              <button
                type="button"
                className="home-hero__crest-btn"
                aria-label="Previous essential"
                onClick={() => cycleEssential(-1)}
              >
                &lsaquo;
              </button>
              <button
                type="button"
                className="home-hero__crest-btn"
                aria-label="Next essential"
                onClick={() => cycleEssential(1)}
              >
                &rsaquo;
              </button>
            </div>
          </div>

          <ul
            ref={essentialsTrackRef}
            className="essentials-carousel"
            aria-label="Pillow essentials"
          >
            {essentialShowcase.map((item, index) => {
              const matchedProduct = featuredProducts.find(
                (p) => p.category.slug === item.slug,
              );
              const matchedPrice = matchedProduct
                ? (matchedProduct.salePrice ?? matchedProduct.price)
                : undefined;
              const priceLabel = matchedPrice
                ? formatMoney(matchedPrice)
                : "View collection";
              const isAdded = quickAddedSlug === item.slug;

              return (
                <li
                  key={item.slug}
                  className="essentials-carousel__item"
                  data-reveal="up"
                  data-active-essential={index === activeEssentialIndex}
                  style={revealDelay(index * 110)}
                >
                  <article className="essential-card">
                    <Link to={item.to} className="essential-card__media">
                      <img
                        src={item.image}
                        alt={item.imageAlt}
                        width={1152}
                        height={864}
                        loading="lazy"
                        decoding="async"
                        className="essential-card__image"
                      />
                      <span className="essential-card__badge">{item.badge}</span>
                    </Link>

                    <div className="essential-card__body">
                      <div className="essential-card__meta">
                        <h3 className="essential-card__title">
                          <Link to={item.to} className="essential-card__link">
                            {item.title}
                          </Link>
                        </h3>
                        <p className="essential-card__price">{priceLabel}</p>
                      </div>

                      {isAdmin ? (
                        <Link
                          to={item.to}
                          className="essential-card__quick-add"
                        >
                          View
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className="essential-card__quick-add"
                          data-added={isAdded}
                          onClick={() => handleQuickAdd(item.slug)}
                          aria-label={`Quick add ${item.title}`}
                        >
                          {isAdded ? "Added ✓" : "Quick Add +"}
                        </button>
                      )}
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Why Pillow Interactive Feature Showcase */}
      <section className="home-why" aria-labelledby="why-pillow-title">
        <svg
          className="home-why__wave-top"
          viewBox="0 0 1440 88"
          fill="none"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 44C280 86 580 82 880 42C1140 8 1310 14 1440 46V88H0V44Z"
            fill="#EAE0D5"
          />
        </svg>

        <div className="home-container home-why__inner">
          <div className="home-why__copy" data-reveal="up">
            <p className="home-eyebrow">WHY PILLOW</p>
            <h2 id="why-pillow-title">Real premium sleep, made smarter.</h2>
            <p className="home-why__subtext">
              Crafted for calm, restorative sleep across Pakistan.
            </p>

            <div className="home-why__icons" role="tablist" aria-label="Pillow benefits">
              {whyPillowFeatures.map((feature) => {
                const isActive = activeWhyId === feature.id;
                return (
                  <button
                    key={feature.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className="home-why__icon-pill"
                    data-active={isActive}
                    onMouseEnter={() => setActiveWhyId(feature.id)}
                    onClick={() => setActiveWhyId(feature.id)}
                  >
                    <span className="home-why__icon-circle">
                      <WhyFeatureIcon id={feature.id} />
                    </span>
                    <span>{feature.pillLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="home-why__cta-wrap">
              <Link
                to="/shop/pillows"
                className="pillow-link--button home-hero__cta-primary"
              >
                Find Your Perfect Pillow
              </Link>
            </div>
          </div>

          <div className="home-why__visual" data-reveal="scale">
            <div className="home-why__stage">
              <img
                src="/images/3d-hero-image.png"
                alt="Cloud-soft natural cotton-linen pillow anatomy showcase."
                width={576}
                height={576}
                loading="lazy"
                decoding="async"
                className="home-why__pillow-img"
              />
              <div className="home-why__shadow" aria-hidden="true" />

              {/* Subtle floating cotton/feather accents */}
              <svg
                className="home-why__accent home-why__accent--feather"
                width="36"
                height="36"
                viewBox="0 0 48 48"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M37 8C26 9.5 16.5 18 12 31L9.5 40M12 31C19.5 30 28 24.5 34 16.5"
                  stroke="#9B856E"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>

              <svg
                className="home-why__accent home-why__accent--cotton"
                width="36"
                height="36"
                viewBox="0 0 48 48"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="24" cy="18" r="8.5" fill="#FAF7F2" stroke="#C6B49E" strokeWidth="1" />
                <circle cx="17" cy="24" r="7" fill="#FAF7F2" stroke="#C6B49E" strokeWidth="1" />
                <circle cx="31" cy="24" r="7" fill="#F5EFE6" stroke="#C6B49E" strokeWidth="1" />
              </svg>

              {/* 4 Interactive Pulsing Hotspots */}
              {whyPillowFeatures.map((feature, index) => {
                const isActive = activeWhyId === feature.id;
                return (
                  <div
                    key={feature.id}
                    className={`why-pillow__hotspot ${feature.dotClass}`}
                    data-active={isActive}
                  >
                    <button
                      type="button"
                      className="why-pillow__dot"
                      aria-label={`${feature.title}: ${feature.description}`}
                      aria-pressed={isActive}
                      onMouseEnter={() => setActiveWhyId(feature.id)}
                      onFocus={() => setActiveWhyId(feature.id)}
                      onClick={() => setActiveWhyId(feature.id)}
                    >
                      <span className="why-pillow__dot-ping" aria-hidden="true" />
                      <span className="why-pillow__dot-core" aria-hidden="true">
                        {index + 1}
                      </span>
                    </button>

                    <div className="why-pillow__callout">
                      <p className="why-pillow__callout-title">
                        {feature.title}
                      </p>
                      <p className="why-pillow__callout-desc">
                        {feature.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Mobile/Compact Feature Cards List */}
            <div className="home-why__mobile-cards">
              {whyPillowFeatures.map((feature) => {
                const isActive = activeWhyId === feature.id;
                return (
                  <button
                    key={feature.id}
                    type="button"
                    className="home-why__mobile-card"
                    data-active={isActive}
                    onClick={() => setActiveWhyId(feature.id)}
                  >
                    <span className="why-pillow__callout-title">
                      {feature.title}
                    </span>
                    <span className="why-pillow__callout-desc">
                      {feature.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* E. Perfect Combo Bundle Builder */}
      <section
        className="home-section home-combo"
        id="products"
        aria-labelledby="combo-title"
      >
        <div className="home-container">
          <div className="home-combo__header" data-reveal="up">
            <div>
              <p className="home-eyebrow">CURATED SET</p>
              <h2 id="combo-title">Build Your Sleep Bundle</h2>
              <p className="home-combo__perks">
                Cash on Delivery &bull; Verified PKR Pricing &bull; Direct to Cart
              </p>
            </div>
          </div>

          <div className="home-combo__grid">
            <ul
              className="home-combo__selector"
              aria-label="Select bundle items"
            >
              {bundlePool.map((item, index) => {
                const isSelected = selectedBundleIds.includes(item.slug);
                const itemMoney = item.salePrice ?? item.price;
                const priceText = itemMoney
                  ? formatMoney(itemMoney)
                  : "Details coming soon";

                return (
                  <li
                    key={item.slug}
                    data-reveal="up"
                    style={revealDelay(index * 90)}
                  >
                    <label
                      className="combo-card"
                      data-selected={isSelected}
                    >
                      <input
                        type="checkbox"
                        className="combo-card__checkbox"
                        checked={isSelected}
                        onChange={() => toggleBundleItem(item.slug)}
                        aria-label={`Include ${item.name} (${priceText}) in bundle`}
                      />
                      <span className="combo-card__check-ui" aria-hidden="true">
                        {isSelected ? "✓" : ""}
                      </span>

                      <div className="combo-card__media">
                        <img
                          src={
                            item.images?.[0]?.url ??
                            "/images/optimized/pillow-product-shot.webp"
                          }
                          alt={item.images?.[0]?.altText ?? item.name}
                          width={1024}
                          height={1024}
                          loading="lazy"
                          decoding="async"
                          className="combo-card__image"
                        />
                      </div>

                      <div className="combo-card__body">
                        <h3 className="combo-card__name">{item.name}</h3>
                        <p className="combo-card__price">{priceText}</p>
                      </div>
                    </label>
                  </li>
                );
              })}
            </ul>

            <aside
              className="combo-summary"
              aria-label="Live bundle summary"
              data-reveal="up"
              style={revealDelay(160)}
            >
              <p className="combo-summary__badge">CASH ON DELIVERY</p>
              <h3 className="combo-summary__title">Your Sleep Bundle</h3>
              <p className="combo-summary__count">
                {selectedBundleItems.length === 0
                  ? "No items selected"
                  : `${selectedBundleItems.length} ${selectedBundleItems.length === 1 ? "item" : "items"} selected`}
              </p>

              <ul className="combo-summary__list">
                {selectedBundleItems.length > 0 ? (
                  selectedBundleItems.map((item) => {
                    const itemMoney = item.salePrice ?? item.price;
                    return (
                      <li key={item.slug} className="combo-summary__list-item">
                        <span>{item.name}</span>
                        <span>
                          {itemMoney ? formatMoney(itemMoney) : "Coming soon"}
                        </span>
                      </li>
                    );
                  })
                ) : (
                  <li className="combo-summary__empty">
                    Select one or more essentials on the left to build your
                    combo.
                  </li>
                )}
              </ul>

              <div className="combo-summary__totals">
                <div className="combo-summary__row combo-summary__row--final">
                  <span>Bundle Total</span>
                  <span>
                    {formatMoney({
                      amountMinor: bundleOriginalTotalMinor,
                      currency: bundleCurrency,
                    })}
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="combo-summary__cta"
                disabled={isAdmin || selectedBundleItems.length === 0}
                onClick={handleBundleCheckout}
              >
                {isAdmin
                  ? "Admin Accounts Cannot Checkout"
                  : "Add Bundle to Cart & Checkout"}
              </button>
            </aside>
          </div>
        </div>
      </section>

      {/* Real Sleep, Real Stories */}
      <section
        className="home-stories"
        id="reviews"
        aria-labelledby="stories-title"
      >
        <svg
          className="home-stories__wave-top"
          viewBox="0 0 1440 88"
          fill="none"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 52C300 8 620 12 940 52C1180 82 1330 76 1440 42V88H0V52Z"
            fill="#F4ECE2"
          />
        </svg>

        <div className="home-container home-stories__inner">
          <div className="home-stories__intro" data-reveal="up">
            <p className="home-eyebrow">VERIFIED SLEEPERS</p>
            <h2 id="stories-title">Real Sleep, Real Stories</h2>
            <div className="home-stories__summary-badge">
              <span className="home-stories__score">4.9</span>
              <span className="home-stories__stars" aria-hidden="true">
                ★★★★★
              </span>
              <span className="home-stories__count">
                Based on 24,180 reviews
              </span>
            </div>
            <p className="home-stories__lead">
              Hear how sleepers across thousands of bedrooms rest deeper with
              Pillow&apos;s organic cotton-linen essentials.
            </p>
            <Link
              to="/shop"
              className="pillow-link--button home-hero__cta-primary"
            >
              Read All Reviews
            </Link>
          </div>

          <ul className="home-stories__grid" aria-label="Customer stories">
            {customerStories.map((story, index) => (
              <li
                key={story.id}
                className="story-column"
                data-reveal="up"
                style={revealDelay(index * 100)}
              >
                <div className="story-media-card">
                  <img
                    src={story.image}
                    alt={story.imageAlt}
                    width={1152}
                    height={864}
                    loading="lazy"
                    decoding="async"
                    className="story-media-card__image"
                  />
                  <div className="story-media-card__scrim" aria-hidden="true" />

                  <button
                    type="button"
                    className="story-media-card__play"
                    aria-label={`Play story from ${story.reviewer}`}
                    onClick={() => setActiveStoryId(story.id)}
                  >
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M8 5.5v13l10.5-6.5L8 5.5z" />
                    </svg>
                  </button>

                  <div className="story-media-card__overlay">
                    <p className="story-media-card__reviewer">
                      {story.reviewer} &bull; {story.duration}
                    </p>
                    <p className="story-media-card__quote">
                      &ldquo;{story.shortQuote}&rdquo;
                    </p>
                  </div>
                </div>

                <article className="story-review-card">
                  <p className="story-review-card__stars" aria-label="5 out of 5 stars">
                    ★★★★★
                  </p>
                  <p className="story-review-card__text">{story.reviewText}</p>
                  <p className="story-review-card__author">
                    {story.reviewer} &middot; Verified Buyer
                  </p>
                </article>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {activeStory && (
        <div
          className="story-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="story-modal-title"
          onClick={() => setActiveStoryId(null)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setActiveStoryId(null);
          }}
        >
          <div
            className="story-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="story-modal__header">
              <h3 id="story-modal-title">
                {activeStory.reviewer} &mdash; Sleep Story ({activeStory.duration})
              </h3>
              <button
                type="button"
                className="story-modal__close"
                aria-label="Close story preview"
                onClick={() => setActiveStoryId(null)}
                autoFocus
              >
                &times;
              </button>
            </div>
            <div className="story-modal__media">
              <img
                src={activeStory.image}
                alt={activeStory.imageAlt}
                width={1152}
                height={864}
              />
            </div>
            <p className="story-modal__quote">
              &ldquo;{activeStory.shortQuote}&rdquo;
            </p>
            <p className="story-modal__note">{activeStory.reviewText}</p>
          </div>
        </div>
      )}

      {/* F. Brand Story Section */}
      <section
        className="home-section home-story"
        id="about"
        aria-labelledby="story-title"
      >
        <div className="home-container home-story__inner">
          <div className="home-story__media" data-reveal="scale">
            <img
              src="/images/optimized/textile-macro-texture.webp"
              alt="Close-up view of neutral woven home textiles."
              width={1024}
              height={1024}
              loading="lazy"
              decoding="async"
            />
          </div>
          <div
            className="home-story__content"
            data-reveal="up"
            style={revealDelay(120)}
          >
            <p className="home-eyebrow">About Pillow</p>
            <h2 id="story-title">
              Considered home textiles, simply presented.
            </h2>
            <p>
              Pillow is a home-textile and living store built around calm
              neutral tones, tactile surfaces, and uncomplicated essentials for
              the bedroom.
            </p>
            <p>
              From crisp bedsheets to supportive pillows and tailored pillow
              covers, every category is curated to bring warmth and quiet
              balance to the spaces you live in every day.
            </p>
            <Link to="/shop" className="home-section__more">
              Explore the collection
            </Link>
          </div>
        </div>
      </section>

      {/* G. Visual Lifestyle Section */}
      <section
        className="home-section home-lifestyle"
        aria-labelledby="lifestyle-title"
      >
        <div className="home-container">
          <div className="home-lifestyle__grid">
            <figure className="home-lifestyle__primary" data-reveal="scale">
              <img
                src="/images/optimized/warm-minimalist-bedroom-with-sunlit-textures-1.webp"
                alt="Sunlit minimalist bedroom dressed in warm neutral bedding."
                width={1536}
                height={1024}
                loading="lazy"
                decoding="async"
              />
            </figure>

            <div className="home-lifestyle__aside">
              <figure
                className="home-lifestyle__secondary"
                data-reveal="scale"
                style={revealDelay(120)}
              >
                <img
                  src="/images/optimized/premium-bedroom-lifestyle.webp"
                  alt="Layered neutral pillows and bedding in a calm bedroom setting."
                  width={1344}
                  height={756}
                  loading="lazy"
                  decoding="async"
                />
              </figure>
              <div
                className="home-lifestyle__caption"
                data-reveal="up"
                style={revealDelay(180)}
              >
                <p className="home-eyebrow">Living Spaces</p>
                <h2 id="lifestyle-title">Dressed for rest.</h2>
                <p>
                  Warm cream, cashmere, and almond tones layered for an
                  effortless bedroom atmosphere.
                </p>
                <Link to="/shop/bedsheets" className="home-section__more">
                  Shop Bedsheets
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* H. Newsletter Section */}
      <section
        className="home-section home-newsletter"
        id="newsletter"
        aria-labelledby="newsletter-title"
      >
        <div className="home-container">
          <div className="home-newsletter__inner" data-reveal="up">
            <div className="home-newsletter__copy">
              <p className="home-eyebrow">Journal &amp; Updates</p>
              <h2 id="newsletter-title">Stay close to Pillow.</h2>
              <p>
                Enter your email to preview our upcoming studio notes and
                seasonal collection updates.
              </p>
            </div>

            <div className="home-newsletter__form-wrap">
              {newsletterStatus === "preview" ? (
                <div
                  className="home-newsletter__confirmation"
                  role="status"
                  aria-live="polite"
                >
                  <p>
                    Thank you for your interest. Mailing list sign-ups are not
                    yet connected to a backend service.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setNewsletterStatus("idle")}
                  >
                    Enter another email
                  </Button>
                </div>
              ) : (
                <form
                  className="home-newsletter__form"
                  onSubmit={handleNewsletterSubmit}
                  noValidate
                >
                  <label htmlFor="newsletter-email" className="sr-only">
                    Email address
                  </label>
                  <input
                    id="newsletter-email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    placeholder="Enter your email address"
                    value={newsletterEmail}
                    onChange={(event) => {
                      setNewsletterEmail(event.currentTarget.value);
                      if (newsletterStatus === "invalid") {
                        setNewsletterStatus("idle");
                      }
                    }}
                    aria-invalid={newsletterStatus === "invalid"}
                    className="home-newsletter__input"
                  />
                  <Button type="submit" variant="primary">
                    Notify Me
                  </Button>
                </form>
              )}
              {newsletterStatus === "invalid" && (
                <p className="home-newsletter__error" role="alert">
                  Please enter a valid email address.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
