import { useState } from "react";
import type { Route } from "./+types/product";
import { Link } from "../components/ui";
import { getCategoryBySlug } from "../data/categories";
import { fetchProductBySlug } from "../services/product-api.server";
import type { Product } from "../types/product";
import { formatMoney } from "../utils/format-money";
import { useCart } from "../utils/cart";
import { buildSeoMeta } from "../utils/seo";
import "./catalogue.css";

export interface ProductDetailLoaderData {
  product: Product | null;
  apiError: string | null;
  isDevPreview?: boolean;
}

const DEV_PREVIEW_PRODUCT: Product = {
  id: "dev-preview-pillow",
  slug: "dev-preview",
  name: "Cloud-Soft Cotton Pillow (Dev Preview)",
  category: { slug: "pillows" },
  description:
    "Development-only preview fixture using existing Pillow project assets to verify gallery thumbnails, variant selection, pricing, and responsive layout.",
  images: [
    {
      url: "/images/optimized/pillow-product-shot.webp",
      altText: "Natural cotton-linen sleeping pillow studio view.",
    },
    {
      url: "/images/optimized/pillows-lifestyle.webp",
      altText: "Neutral pillows arranged on a bed.",
    },
    {
      url: "/images/optimized/pillow-cover-product-shot.webp",
      altText: "Tailored cashmere linen pillow cover.",
    },
  ],
  price: { amountMinor: 550000, currency: "PKR" },
  salePrice: { amountMinor: 450000, currency: "PKR" },
  variants: [
    {
      id: "var-standard",
      sku: "PLW-STD-01",
      options: [
        { name: "Size", value: "Standard" },
        { name: "Tone", value: "Cotton Cream" },
      ],
      price: { amountMinor: 550000, currency: "PKR" },
      salePrice: { amountMinor: 450000, currency: "PKR" },
    },
    {
      id: "var-king",
      sku: "PLW-KNG-02",
      options: [
        { name: "Size", value: "King" },
        { name: "Tone", value: "Warm Cashmere" },
      ],
      price: { amountMinor: 680000, currency: "PKR" },
      salePrice: { amountMinor: 590000, currency: "PKR" },
      images: [
        {
          url: "/images/optimized/pillow-cover-product-shot.webp",
          altText: "Warm Cashmere King pillow cover studio view.",
        },
        {
          url: "/images/optimized/bedsheet-product-shot.webp",
          altText: "Folded neutral cotton-linen bedding.",
        },
      ],
    },
  ],
  materials: [
    { name: "Organic Cotton Percale", compositionPercent: 100 },
  ],
  dimensions: { unit: "cm", length: 70, width: 50, height: 15 },
  careInstructions: [
    "Machine wash cold on gentle cycle.",
    "Tumble dry low or line dry.",
  ],
  status: "active",
};

export async function loader({
  params,
}: Route.LoaderArgs): Promise<ProductDetailLoaderData> {
  if (import.meta.env.DEV && params.slug === "dev-preview") {
    return {
      product: DEV_PREVIEW_PRODUCT,
      apiError: null,
      isDevPreview: true,
    };
  }

  const result = await fetchProductBySlug(params.slug);

  if (!result.ok) {
    if (result.notFound) {
      throw new Response("Product not found", { status: 404 });
    }

    return {
      product: null,
      apiError: result.error,
    };
  }

  return {
    product: result.product,
    apiError: null,
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  const product = loaderData?.product;
  if (!product) {
    return buildSeoMeta({
      title: "Product unavailable | Pillow",
      description: "Product details are currently unavailable.",
      path: "/shop",
    });
  }

  return buildSeoMeta({
    title: product.seo?.title || `${product.name} | Pillow`,
    description:
      product.seo?.description ||
      product.description ||
      `${product.name} at Pillow.`,
    path: `/products/${product.slug}`,
    image: product.images?.[0]?.url,
    type: "product",
  });
}

export default function ProductDetailPage({
  loaderData,
}: {
  loaderData: ProductDetailLoaderData;
}) {
  const { product, apiError, isDevPreview } = loaderData;
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(
    product?.variants?.[0]?.id,
  );
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [cartNotice, setCartNotice] = useState(false);
  const { addItem, isAdmin } = useCart();

  if (apiError || !product) {
    return (
      <main className="catalogue-page product-detail-page">
        <div className="catalogue-container">
          <Link to="/shop" className="category-page__back">
            Back to Shop
          </Link>
          <section className="category-page__empty" role="alert">
            <h1>Product unavailable</h1>
            <p>{apiError ?? "Unable to display this product right now."}</p>
          </section>
        </div>
      </main>
    );
  }

  const category = getCategoryBySlug(product.category.slug);
  const selectedVariant = product.variants?.find(
    (variant) => variant.id === selectedVariantId,
  );

  const galleryImages =
    selectedVariant?.images && selectedVariant.images.length > 0
      ? selectedVariant.images
      : (product.images ?? []);
  const safeImageIndex =
    activeImageIndex < galleryImages.length ? activeImageIndex : 0;
  const primaryImage = galleryImages[safeImageIndex];

  const effectiveSalePrice = selectedVariant?.salePrice ?? product.salePrice;
  const effectivePrice = selectedVariant?.price ?? product.price;
  const detailsComingSoon = product.detailsStatus === "coming-soon";

  const dimensionParts = product.dimensions
    ? [
        product.dimensions.length !== undefined
          ? `Length: ${product.dimensions.length} ${product.dimensions.unit}`
          : null,
        product.dimensions.width !== undefined
          ? `Width: ${product.dimensions.width} ${product.dimensions.unit}`
          : null,
        product.dimensions.height !== undefined
          ? `Height: ${product.dimensions.height} ${product.dimensions.unit}`
          : null,
      ].filter((part): part is string => part !== null)
    : [];

  function handleSelectVariant(variantId: string) {
    setSelectedVariantId(variantId);
    setActiveImageIndex(0);
    setCartNotice(false);
  }

  function handleQuantityDelta(delta: number) {
    setQuantity((prev) => Math.max(1, Math.min(99, prev + delta)));
    setCartNotice(false);
  }

  const offerMoney = effectiveSalePrice ?? effectivePrice;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    ...(product.description ? { description: product.description } : {}),
    ...(galleryImages.length > 0
      ? { image: galleryImages.map((img) => img.url) }
      : {}),
    ...(offerMoney && !detailsComingSoon
      ? {
          offers: {
            "@type": "Offer",
            priceCurrency: offerMoney.currency,
            price: (offerMoney.amountMinor / 100).toFixed(2),
            availability:
              product.stockQuantity === 0
                ? "https://schema.org/OutOfStock"
                : "https://schema.org/InStock",
          },
        }
      : {}),
  };

  return (
    <main className="catalogue-page product-detail-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <div className="catalogue-container">
        <nav className="product-detail__breadcrumb" aria-label="Breadcrumb">
          <Link to="/shop" className="product-detail__crumb-link">
            Shop
          </Link>
          {category && (
            <>
              <span aria-hidden="true">/</span>
              <Link
                to={`/shop/${category.slug}`}
                className="product-detail__crumb-link"
              >
                {category.name}
              </Link>
            </>
          )}
          <span aria-hidden="true">/</span>
          <span className="product-detail__crumb-current">{product.name}</span>
        </nav>

        <article
          className="product-detail__grid"
          aria-labelledby="product-title"
        >
          {isDevPreview && (
            <p className="product-detail__dev-banner" role="note">
              Development-only preview fixture (no live database product).
            </p>
          )}
          {/* Left Column: Image Gallery + Thumbnails */}
          <div className="product-detail__gallery">
            <div className="product-detail__media">
              {primaryImage ? (
                <img
                  key={primaryImage.url}
                  className="product-detail__image"
                  src={primaryImage.url}
                  alt={primaryImage.altText}
                  fetchPriority="high"
                  decoding="async"
                />
              ) : (
                <div
                  className="product-detail__placeholder"
                  role="img"
                  aria-label={`Image of ${product.name} is not available`}
                >
                  <span aria-hidden="true">Image unavailable</span>
                </div>
              )}
              {effectiveSalePrice && (
                <span className="product-detail__badge">Sale</span>
              )}
            </div>

            {galleryImages.length > 1 && (
              <ul
                className="product-detail__thumbnails"
                aria-label="Product gallery thumbnails"
              >
                {galleryImages.map((image, index) => {
                  const isActive = index === safeImageIndex;
                  return (
                    <li key={`${image.url}-${index}`}>
                      <button
                        type="button"
                        className="product-detail__thumb-btn"
                        data-active={isActive}
                        aria-label={`View image ${index + 1} of ${galleryImages.length}`}
                        aria-pressed={isActive}
                        onClick={() => setActiveImageIndex(index)}
                      >
                        <img
                          src={image.url}
                          alt={image.altText}
                          loading="lazy"
                          decoding="async"
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Right Column: Product Information, Variants, Quantity & Cart */}
          <div className="product-detail__info">
            {category && <p className="catalogue-eyebrow">{category.name}</p>}
            <h1 id="product-title">{product.name}</h1>

            {(effectiveSalePrice || effectivePrice) && (
              <div className="product-detail__price-row">
                {effectiveSalePrice ? (
                  <>
                    <p className="product-detail__price">
                      {formatMoney(effectiveSalePrice)}
                    </p>
                    {effectivePrice && (
                      <p className="product-detail__price product-detail__price--regular">
                        <span className="sr-only">Regular price: </span>
                        {formatMoney(effectivePrice)}
                      </p>
                    )}
                  </>
                ) : (
                  effectivePrice && (
                    <p className="product-detail__price">
                      {formatMoney(effectivePrice)}
                    </p>
                  )
                )}
              </div>
            )}

            {product.description && (
              <p className="product-detail__description">
                {product.description}
              </p>
            )}

            {product.variants && product.variants.length > 0 && (
              <section
                className="product-detail__variants"
                aria-label="Product options"
              >
                <div className="product-detail__variants-header">
                  <h2>Select Option</h2>
                  {selectedVariant?.sku && (
                    <span className="product-detail__sku">
                      SKU: {selectedVariant.sku}
                    </span>
                  )}
                </div>
                <div className="product-detail__variant-grid">
                  {product.variants.map((variant) => {
                    const isSelected = variant.id === selectedVariant?.id;
                    const optionSummary = variant.options
                      .map((opt) => `${opt.name}: ${opt.value}`)
                      .join(" · ");
                    const variantPrice = variant.salePrice ?? variant.price;

                    return (
                      <button
                        key={variant.id}
                        type="button"
                        className="product-detail__variant-btn"
                        data-selected={isSelected}
                        aria-pressed={isSelected}
                        onClick={() => handleSelectVariant(variant.id)}
                      >
                        <span className="product-detail__variant-label">
                          {optionSummary}
                        </span>
                        {variantPrice && (
                          <span className="product-detail__variant-price">
                            {formatMoney(variantPrice)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {detailsComingSoon ? (
              <p className="product-detail__availability" role="status">
                Details coming soon. This item is not available for purchase.
              </p>
            ) : isAdmin ? (
              <p className="product-detail__availability" role="status">
                Signed in as Administrator. Admin accounts cannot add items to
                cart or place orders.
              </p>
            ) : (
              <>
                <div className="product-detail__purchase">
                  <div
                    className="product-detail__quantity"
                    aria-label="Quantity selector"
                  >
                    <button
                      type="button"
                      className="product-detail__qty-btn"
                      aria-label="Decrease quantity"
                      disabled={quantity <= 1}
                      onClick={() => handleQuantityDelta(-1)}
                    >
                      &minus;
                    </button>
                    <span
                      className="product-detail__qty-value"
                      aria-live="polite"
                    >
                      {quantity}
                    </span>
                    <button
                      type="button"
                      className="product-detail__qty-btn"
                      aria-label="Increase quantity"
                      disabled={quantity >= 99}
                      onClick={() => handleQuantityDelta(1)}
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    className="product-detail__add-btn"
                    onClick={() => {
                      const activeMoney = effectiveSalePrice ?? effectivePrice;
                      if (!activeMoney) return;
                      const variantLabel = selectedVariant?.options
                        ?.map((opt) => `${opt.name}: ${opt.value}`)
                        .join(" · ");
                      addItem({
                        slug: product.slug,
                        name: product.name,
                        ...(selectedVariant ? { variantId: selectedVariant.id } : {}),
                        ...(variantLabel ? { variantLabel } : {}),
                        ...(primaryImage?.url ? { imageUrl: primaryImage.url } : {}),
                        unitPriceMinor: activeMoney.amountMinor,
                        currency: activeMoney.currency,
                        quantity,
                      });
                      setCartNotice(true);
                    }}
                  >
                    Add to Cart
                  </button>
                </div>

                {cartNotice && (
                  <p
                    className="product-detail__cart-notice"
                    role="status"
                    aria-live="polite"
                  >
                    {`Added ${quantity} × ${product.name} to your cart. `}
                    <Link to="/cart" className="product-detail__crumb-link">
                      View Cart &amp; Checkout
                    </Link>
                  </p>
                )}
              </>
            )}

            {/* Specifications from real product fields */}
            {product.materials && product.materials.length > 0 && (
              <section className="product-detail__section">
                <h2>Materials</h2>
                <ul className="product-detail__list">
                  {product.materials.map((material) => (
                    <li key={material.name}>
                      {material.compositionPercent !== undefined
                        ? `${material.name} (${material.compositionPercent}%)`
                        : material.name}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {dimensionParts.length > 0 && (
              <section className="product-detail__section">
                <h2>Dimensions</h2>
                <ul className="product-detail__list">
                  {dimensionParts.map((part) => (
                    <li key={part}>{part}</li>
                  ))}
                </ul>
              </section>
            )}

            {product.careInstructions &&
              product.careInstructions.length > 0 && (
                <section className="product-detail__section">
                  <h2>Care instructions</h2>
                  <ul className="product-detail__list">
                    {product.careInstructions.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </section>
              )}
          </div>
        </article>
      </div>
    </main>
  );
}
