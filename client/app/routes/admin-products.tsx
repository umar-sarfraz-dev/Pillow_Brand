import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
} from "react";
import type { Route } from "./+types/admin-products";
import {
  Form,
  Link,
  useActionData,
  useNavigation,
  useSearchParams,
} from "react-router";
import { Button, Input, Select, Textarea } from "../components/ui";
import { categories, type CategorySlug } from "../data/categories";
import {
  loadAdminProductsPage,
  submitAdminProductAction,
} from "../services/admin-products.server";
import type { Product, ProductStatus } from "../types/product";
import { formatMoney } from "../utils/format-money";
import "./admin-products.css";

export async function loader({ request }: Route.LoaderArgs) {
  return loadAdminProductsPage(request);
}

export async function action({ request }: Route.ActionArgs) {
  return submitAdminProductAction(request);
}

function getVariantValues(
  variants: Product["variants"],
  names: readonly string[],
) {
  const acceptedNames = new Set(names.map((name) => name.toLowerCase()));
  return [
    ...new Set(
      (variants ?? []).flatMap((variant) =>
        variant.options
          .filter((option) => acceptedNames.has(option.name.toLowerCase()))
          .map((option) => option.value),
      ),
    ),
  ].join(", ");
}

function formatPrice(money: Product["price"]) {
  return money ? (money.amountMinor / 100).toFixed(2) : "";
}

function imageText(product?: Product) {
  return (product?.images ?? [])
    .map((image) => `${image.url} | ${image.altText}`)
    .join("\n");
}

function materialsText(product?: Product) {
  return (product?.materials ?? [])
    .map((m) =>
      m.compositionPercent !== undefined
        ? `${m.name} (${m.compositionPercent}%)`
        : m.name,
    )
    .join(", ");
}

function careText(product?: Product) {
  return (product?.careInstructions ?? []).join("\n");
}

function getStockBadge(stockQuantity?: number) {
  if (stockQuantity === undefined) {
    return { label: "Not set", tone: "neutral" as const };
  }
  if (stockQuantity === 0) {
    return { label: "Out of Stock", tone: "danger" as const };
  }
  if (stockQuantity <= 15) {
    return { label: `Low Stock (${stockQuantity})`, tone: "warning" as const };
  }
  return { label: `In Stock (${stockQuantity})`, tone: "success" as const };
}

const PROJECT_IMAGE_PRESETS = [
  {
    url: "/images/optimized/pillow-product-shot.webp",
    label: "Pillow Shot",
    alt: "Neutral sleeping pillow",
  },
  {
    url: "/images/optimized/pillow-cover-product-shot.webp",
    label: "Pillow Cover",
    alt: "Natural linen pillow cover",
  },
  {
    url: "/images/optimized/bedsheet-product-shot.webp",
    label: "Bedsheet Set",
    alt: "Folded cotton-linen bedsheet",
  },
  {
    url: "/images/optimized/pillows-lifestyle.webp",
    label: "Pillows Lifestyle",
    alt: "Pillows arranged on a bed",
  },
  {
    url: "/images/optimized/bedsheets-lifestyle.webp",
    label: "Bedsheets Lifestyle",
    alt: "Neutral bedsheets on a bed",
  },
] as const;

function BrandFeatherIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z" />
      <line x1="16" y1="8" x2="2" y2="22" />
      <line x1="17.5" y1="15" x2="9" y2="15" />
    </svg>
  );
}

function DashboardIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}

function ProductsIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5" />
      <path d="M12 22V12" />
    </svg>
  );
}

function StorefrontIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 9l2.45-4.9A2 2 0 0 1 7.24 3h9.52a2 2 0 0 1 1.8 1.1L21 9" />
      <path d="M3 9v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9" />
      <path d="M9 21V12h6v9" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

function UploadImageIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m21 15-4.5-4.5a1.5 1.5 0 0 0-2.1 0L7 18" />
    </svg>
  );
}

interface EditorImageItem {
  key: string;
  kind: "saved" | "upload";
  previewUrl: string;
  url?: string;
  file?: File;
  altText: string;
}

const ALLOWED_IMAGE_TYPES = new Set(["image/webp", "image/jpeg", "image/png"]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function ProductEditor({
  product,
  onClose,
}: {
  product?: Product;
  onClose: () => void;
}) {
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting =
    navigation.state === "submitting" &&
    (navigation.formData?.get("intent") === "create" ||
      navigation.formData?.get("intent") === "update");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [cloudinaryUrl, setCloudinaryUrl] = useState("");
  const [images, setImages] = useState<EditorImageItem[]>(() =>
    (product?.images ?? []).map((img, idx) => ({
      key: `saved-${idx}-${img.url}`,
      kind: "saved",
      previewUrl: img.url,
      url: img.url,
      altText: img.altText ?? "",
    })),
  );

  const error =
    actionData?.intent === (product ? "update" : "create")
      ? actionData.error
      : undefined;

  useEffect(() => {
    const input = fileInputRef.current;
    if (!input || typeof DataTransfer === "undefined") return;
    const transfer = new DataTransfer();
    for (const item of images) {
      if (item.kind === "upload" && item.file) {
        transfer.items.add(item.file);
      }
    }
    input.files = transfer.files;
  }, [images]);

  useEffect(() => {
    return () => {
      for (const item of images) {
        if (item.kind === "upload" && item.previewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(item.previewUrl);
        }
      }
    };
  }, []);

  function addFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);

    const nextItems: EditorImageItem[] = [];
    for (const file of Array.from(fileList)) {
      if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        setUploadError("Only WebP, JPG, and PNG images are supported.");
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setUploadError(`"${file.name}" exceeds the 5 MB per-image limit.`);
        continue;
      }
      nextItems.push({
        key: `upload-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        kind: "upload",
        previewUrl: URL.createObjectURL(file),
        file,
        altText: "",
      });
    }

    if (nextItems.length > 0) {
      setImages((prev) => [...prev, ...nextItems]);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    addFiles(event.dataTransfer.files);
  }

  function togglePresetImage(url: string, alt: string) {
    setUploadError(null);
    setImages((prev) => {
      const exists = prev.some((item) => item.url === url);
      if (exists) {
        return prev.filter((item) => item.url !== url);
      }
      return [
        ...prev,
        {
          key: `preset-${url}`,
          kind: "saved",
          previewUrl: url,
          url,
          altText: alt,
        },
      ];
    });
  }

  function removeImage(key: string) {
    setImages((prev) => {
      const target = prev.find((item) => item.key === key);
      if (target?.kind === "upload" && target.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.key !== key);
    });
  }

  function addCloudinaryUrl() {
    const trimmed = cloudinaryUrl.trim();
    if (!trimmed) return;
    let isValid = false;
    try {
      const parsed = new URL(trimmed);
      isValid =
        parsed.protocol === "https:" &&
        parsed.hostname === "res.cloudinary.com" &&
        parsed.pathname.length > 1 &&
        !trimmed.includes("..");
    } catch {
      isValid = false;
    }

    if (!isValid) {
      setUploadError(
        "Enter a valid https://res.cloudinary.com/... image URL.",
      );
      return;
    }

    setUploadError(null);
    setImages((prev) => {
      if (prev.some((item) => item.url === trimmed)) return prev;
      return [
        ...prev,
        {
          key: `cloudinary-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          kind: "saved",
          previewUrl: trimmed,
          url: trimmed,
          altText: product?.name ?? "",
        },
      ];
    });
    setCloudinaryUrl("");
  }

  function makePrimary(index: number) {
    if (index <= 0) return;
    setImages((prev) => {
      const next = [...prev];
      const [chosen] = next.splice(index, 1);
      if (!chosen) return prev;
      next.unshift(chosen);
      return next;
    });
  }

  function updateAltText(key: string, altText: string) {
    setImages((prev) =>
      prev.map((item) => (item.key === key ? { ...item, altText } : item)),
    );
  }

  const serializedSavedImages = images
    .filter((item) => item.kind === "saved" && item.url)
    .map((item) => `${item.url} | ${item.altText.trim()}`)
    .join("\n");

  const uploadItems = images.filter((item) => item.kind === "upload");

  return (
    <section
      className="admin-product-editor"
      aria-labelledby="admin-product-editor-title"
    >
      <header className="admin-product-editor__header">
        <div>
          <p className="admin-products__eyebrow">
            {product ? "Catalogue entry" : "New catalogue entry"}
          </p>
          <h2 id="admin-product-editor-title">
            {product ? `Edit: ${product.name}` : "Create product"}
          </h2>
        </div>
        <button
          className="admin-products__text-button"
          type="button"
          onClick={onClose}
        >
          Close
        </button>
      </header>

      {error && (
        <p className="admin-products__alert" role="alert">
          {error}
        </p>
      )}

      <Form
        method="post"
        encType="multipart/form-data"
        className="admin-product-form"
      >
        <input
          type="hidden"
          name="intent"
          value={product ? "update" : "create"}
        />
        {product && <input type="hidden" name="productId" value={product.id} />}

        <div className="admin-product-form__grid">
          <Input
            name="name"
            label="Product name"
            required
            maxLength={200}
            defaultValue={product?.name ?? ""}
          />
          <Input
            name="slug"
            label="Product URL slug"
            required
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            helperText="Lowercase letters, numbers and hyphens."
            defaultValue={product?.slug ?? ""}
          />
          <Select
            name="category"
            label="Category"
            required
            options={categories.map(({ slug, name }) => ({
              value: slug,
              label: name,
            }))}
            defaultValue={product?.category.slug ?? ""}
          />
          <Select
            name="status"
            label="Catalogue status"
            required
            options={[
              { value: "draft", label: "Draft" },
              { value: "active", label: "Active" },
              { value: "archived", label: "Archived" },
            ]}
            defaultValue={product?.status ?? "draft"}
          />
          <Select
            name="detailsStatus"
            label="Product details"
            required
            options={[
              { value: "coming-soon", label: "Details coming soon" },
              { value: "complete", label: "Complete — purchase enabled" },
            ]}
            defaultValue={product?.detailsStatus ?? "coming-soon"}
            helperText="Incomplete entries stay non-purchasable."
          />
        </div>

        <Textarea
          name="description"
          label="Description"
          rows={4}
          maxLength={5000}
          defaultValue={product?.description ?? ""}
        />

        <fieldset className="admin-product-form__fieldset">
          <legend>Product images</legend>
          <input type="hidden" name="images" value={serializedSavedImages} />
          {uploadItems.map((item) => (
            <input
              key={`alt-${item.key}`}
              type="hidden"
              name="pendingImageAlt"
              value={item.altText}
            />
          ))}

          <input
            ref={fileInputRef}
            id="admin-image-upload"
            name="imageUpload"
            type="file"
            accept="image/webp,image/jpeg,image/png"
            multiple
            className="sr-only"
            onChange={(event) => addFiles(event.currentTarget.files)}
          />

          <div
            className="admin-dropzone"
            data-dragging={isDragging}
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <div className="admin-dropzone__icon">
              <UploadImageIcon />
            </div>
            <div className="admin-dropzone__copy">
              <p className="admin-dropzone__title">
                Drag and drop product images here
              </p>
              <p className="admin-dropzone__hint">
                WebP, JPG, or PNG &middot; Maximum 5 MB per image &middot; First
                image is primary
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="admin-dropzone__button"
              onClick={() => fileInputRef.current?.click()}
            >
              <UploadImageIcon />
              <span>Choose Images</span>
            </Button>
          </div>

          {uploadError && (
            <p className="admin-products__alert" role="alert">
              {uploadError}
            </p>
          )}

          <div
            style={{
              display: "flex",
              gap: "0.5rem",
              alignItems: "flex-end",
              marginTop: "0.75rem",
              flexWrap: "wrap",
            }}
          >
            <div style={{ flex: "1 1 260px" }}>
              <Input
                name="cloudinaryUrlInput"
                label="Or add a Cloudinary image URL"
                type="url"
                placeholder="https://res.cloudinary.com/..."
                value={cloudinaryUrl}
                onChange={(event) => setCloudinaryUrl(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addCloudinaryUrl();
                  }
                }}
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={addCloudinaryUrl}
            >
              Add URL
            </Button>
          </div>

          {isSubmitting && (
            <p className="admin-dropzone__status" role="status">
              Uploading images and saving product&hellip;
            </p>
          )}

          {images.length > 0 && (
            <div className="admin-image-gallery">
              <p className="admin-image-gallery__label">
                Selected Images ({images.length})
              </p>
              <ul className="admin-image-grid">
                {images.map((item, index) => (
                  <li
                    key={item.key}
                    className="admin-image-card"
                    data-primary={index === 0}
                  >
                    <div className="admin-image-card__preview">
                      <img
                        src={item.previewUrl}
                        alt={item.altText || "Product image preview"}
                      />
                      {index === 0 ? (
                        <span className="admin-image-card__primary-badge">
                          Primary
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="admin-image-card__set-primary"
                          onClick={() => makePrimary(index)}
                        >
                          Set Primary
                        </button>
                      )}
                      <button
                        type="button"
                        className="admin-image-card__remove"
                        aria-label={`Remove image ${index + 1}`}
                        onClick={() => removeImage(item.key)}
                      >
                        &times;
                      </button>
                    </div>
                    <input
                      type="text"
                      className="admin-image-card__alt"
                      placeholder="Optional alt text"
                      aria-label={`Alt text for image ${index + 1}`}
                      value={item.altText}
                      onChange={(event) =>
                        updateAltText(item.key, event.currentTarget.value)
                      }
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="admin-product-form__presets">
            <span className="admin-product-form__hint">
              Or select from existing Pillow studio assets:
            </span>
            <ul className="admin-preset-grid">
              {PROJECT_IMAGE_PRESETS.map((preset) => {
                const isSelected = images.some(
                  (item) => item.url === preset.url,
                );
                return (
                  <li key={preset.url}>
                    <button
                      type="button"
                      className="admin-preset-card"
                      data-selected={isSelected}
                      aria-pressed={isSelected}
                      onClick={() => togglePresetImage(preset.url, preset.alt)}
                    >
                      <img src={preset.url} alt={preset.alt} loading="lazy" />
                      <span>{preset.label}</span>
                      {isSelected && (
                        <span
                          className="admin-preset-card__check"
                          aria-hidden="true"
                        >
                          ✓
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </fieldset>

        <fieldset className="admin-product-form__fieldset">
          <legend>Pricing</legend>
          <p className="admin-product-form__hint">
            Only enter verified prices. Leave blank when the price is not known.
          </p>
          <div className="admin-product-form__grid admin-product-form__grid--pricing">
            <Input
              name="price"
              label="Regular price"
              type="text"
              inputMode="decimal"
              pattern="(?:0|[1-9]\d*)(?:\.\d{1,2})?"
              placeholder="Leave blank if unknown"
              defaultValue={formatPrice(product?.price)}
            />
            <Input
              name="salePrice"
              label="Sale price"
              type="text"
              inputMode="decimal"
              pattern="(?:0|[1-9]\d*)(?:\.\d{1,2})?"
              placeholder="Optional"
              defaultValue={formatPrice(product?.salePrice)}
            />
            <Input
              name="currency"
              label="Currency (ISO 4217)"
              maxLength={3}
              minLength={3}
              pattern="[A-Za-z]{3}"
              placeholder="e.g. PKR"
              defaultValue={
                product?.price?.currency ?? product?.salePrice?.currency ?? ""
              }
            />
          </div>
          {product?.price && (
            <label className="admin-product-form__checkbox">
              <input type="checkbox" name="clearPrice" />
              Remove regular price
            </label>
          )}
          {product?.salePrice && (
            <label className="admin-product-form__checkbox">
              <input type="checkbox" name="clearSalePrice" />
              Remove sale price
            </label>
          )}
        </fieldset>

        <fieldset className="admin-product-form__fieldset">
          <legend>Options and inventory</legend>
          <div className="admin-product-form__grid">
            <Input
              name="sizes"
              label="Sizes"
              placeholder="Comma-separated verified sizes"
              defaultValue={getVariantValues(product?.variants, ["size"])}
            />
            <Input
              name="colours"
              label="Colours"
              placeholder="Comma-separated verified colours"
              defaultValue={getVariantValues(product?.variants, [
                "colour",
                "color",
              ])}
            />
            <Input
              name="stockQuantity"
              label="Stock quantity"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              placeholder="Leave blank if unknown"
              defaultValue={product?.stockQuantity ?? ""}
              helperText="Optional verified available-unit count."
            />
          </div>
          {product?.stockQuantity !== undefined && (
            <label className="admin-product-form__checkbox">
              <input type="checkbox" name="clearStock" />
              Remove stock count
            </label>
          )}
        </fieldset>

        <fieldset className="admin-product-form__fieldset">
          <legend>Specifications &amp; Care</legend>
          <Input
            name="materials"
            label="Materials"
            placeholder="e.g. Organic Cotton (100%), Linen (20%)"
            helperText="Comma-separated material names with optional percentage."
            defaultValue={materialsText(product)}
          />

          <div className="admin-product-form__grid admin-product-form__grid--dimensions">
            <Select
              name="dimensionUnit"
              label="Unit"
              options={[
                { value: "cm", label: "cm" },
                { value: "in", label: "in" },
                { value: "mm", label: "mm" },
                { value: "m", label: "m" },
              ]}
              defaultValue={product?.dimensions?.unit ?? "cm"}
            />
            <Input
              name="dimensionLength"
              label="Length"
              type="number"
              min={0}
              step="any"
              placeholder="Optional"
              defaultValue={product?.dimensions?.length ?? ""}
            />
            <Input
              name="dimensionWidth"
              label="Width"
              type="number"
              min={0}
              step="any"
              placeholder="Optional"
              defaultValue={product?.dimensions?.width ?? ""}
            />
            <Input
              name="dimensionHeight"
              label="Height"
              type="number"
              min={0}
              step="any"
              placeholder="Optional"
              defaultValue={product?.dimensions?.height ?? ""}
            />
          </div>

          <Textarea
            name="careInstructions"
            label="Care instructions"
            rows={3}
            placeholder="One instruction per line"
            defaultValue={careText(product)}
          />
        </fieldset>

        <footer className="admin-product-form__actions">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting
              ? "Saving..."
              : product
                ? "Save changes"
                : "Create product"}
          </Button>
        </footer>
      </Form>
    </section>
  );
}

export default function AdminProductsPage({
  loaderData,
}: Route.ComponentProps) {
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [confirmDeleteProduct, setConfirmDeleteProduct] =
    useState<Product | null>(null);
  const [stockEditProductId, setStockEditProductId] = useState<string | null>(
    null,
  );
  const [isCreating, setIsCreating] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ProductStatus>(
    "all",
  );
  const [categoryFilter, setCategoryFilter] = useState<"all" | CategorySlug>(
    "all",
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const actionData = useActionData<typeof action>();
  const data = loaderData;
  const savedNotice = searchParams.get("saved");

  useEffect(() => {
    if (savedNotice === "created") {
      setIsCreating(false);
    } else if (savedNotice === "updated") {
      setEditingProductId(null);
    }
  }, [savedNotice]);

  const clearSavedNotice = () => {
    if (!searchParams.has("saved")) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("saved");
        return next;
      },
      { replace: true },
    );
  };

  if (data.mode === "login") {
    return (
      <main className="admin-products-page admin-products-page--auth">
        <section
          className="admin-login-card"
          aria-labelledby="admin-login-title"
        >
          <div className="admin-login-card__brand">
            <BrandFeatherIcon />
            <span>Pillow &middot; Admin Portal</span>
          </div>
          <h1 id="admin-login-title">Administrator sign in</h1>
          <p>Use your existing administrator account to manage the catalogue.</p>
          {actionData?.intent === "login" && actionData.error && (
            <p className="admin-products__alert" role="alert">
              {actionData.error}
            </p>
          )}
          {data.error && (
            <p className="admin-products__alert" role="alert">
              {data.error}
            </p>
          )}
          <Form method="post" className="admin-login-form">
            <input type="hidden" name="intent" value="login" />
            <Input
              name="email"
              type="email"
              label="Email"
              autoComplete="username"
              required
            />
            <Input
              name="password"
              type="password"
              label="Password"
              autoComplete="current-password"
              minLength={12}
              maxLength={128}
              required
            />
            <Button type="submit" variant="primary">
              Sign in
            </Button>
          </Form>
        </section>
      </main>
    );
  }

  if (data.mode === "forbidden" || data.mode === "error") {
    return (
      <main className="admin-products-page admin-products-page--auth">
        <section className="admin-login-card" role="alert">
          <div className="admin-login-card__brand">
            <BrandFeatherIcon />
            <span>Pillow &middot; Admin Portal</span>
          </div>
          <h1>
            {data.mode === "forbidden"
              ? "Access restricted"
              : "Catalogue unavailable"}
          </h1>
          <p>{data.error}</p>
          {data.mode === "forbidden" && (
            <Form method="post" className="admin-login-form">
              <input type="hidden" name="intent" value="logout" />
              <Button type="submit" variant="outline">
                Sign out
              </Button>
            </Form>
          )}
        </section>
      </main>
    );
  }

  const activeCount = data.products.filter((p) => p.status === "active").length;
  const draftCount = data.products.filter((p) => p.status === "draft").length;
  const archivedCount = data.products.filter(
    (p) => p.status === "archived",
  ).length;
  const completeCount = data.products.filter(
    (p) => p.detailsStatus === "complete",
  ).length;
  const stockedProducts = data.products.filter(
    (p) => p.stockQuantity !== undefined,
  );
  const inStockCount = stockedProducts.filter(
    (p) => (p.stockQuantity ?? 0) > 0,
  ).length;
  const lowStockProducts = stockedProducts.filter(
    (p) => (p.stockQuantity ?? 0) > 0 && (p.stockQuantity ?? 0) <= 15,
  );
  const outOfStockProducts = stockedProducts.filter(
    (p) => (p.stockQuantity ?? 0) === 0,
  );

  const visibleProducts = data.products.filter((product) => {
    const matchesStatus =
      statusFilter === "all" || product.status === statusFilter;
    const matchesCategory =
      categoryFilter === "all" || product.category.slug === categoryFilter;
    const query = search.trim().toLocaleLowerCase();
    const matchesQuery =
      !query ||
      product.name.toLocaleLowerCase().includes(query) ||
      product.slug.toLocaleLowerCase().includes(query);
    return matchesStatus && matchesCategory && matchesQuery;
  });

  const selectedProduct = data.products.find(
    ({ id }) => id === editingProductId,
  );

  return (
    <div className="admin-portal">
      {/* Dark Roasted Espresso Sidebar */}
      <aside className="admin-sidebar" aria-label="Admin navigation">
        <div className="admin-sidebar__brand">
          <span className="admin-sidebar__logo-mark">
            <BrandFeatherIcon />
          </span>
          <div>
            <p className="admin-sidebar__title">Pillow</p>
            <p className="admin-sidebar__subtitle">Admin Portal</p>
          </div>
        </div>

        <nav className="admin-sidebar__nav">
          <a
            href="#admin-overview"
            className="admin-sidebar__link"
            data-active="true"
          >
            <DashboardIcon />
            <span>Dashboard</span>
          </a>
          <a href="#admin-catalog-section" className="admin-sidebar__link">
            <ProductsIcon />
            <span>Products &amp; Inventory</span>
            <span className="admin-sidebar__badge">{data.pagination.total}</span>
          </a>
          <Link to="/admin/orders" className="admin-sidebar__link">
            <span>Orders</span>
          </Link>
          <Link to="/admin/categories" className="admin-sidebar__link">
            <span>Categories</span>
          </Link>
          <Link to="/admin/coupons" className="admin-sidebar__link">
            <span>Discounts &amp; Coupons</span>
          </Link>
          <Link to="/shop" className="admin-sidebar__link">
            <StorefrontIcon />
            <span>Storefront</span>
          </Link>
        </nav>

        <div className="admin-sidebar__footer">
          <div className="admin-sidebar__session">
            <p className="admin-sidebar__session-title">Administrator</p>
            <span className="admin-sidebar__session-pill">Session Active</span>
          </div>
          <Form method="post">
            <input type="hidden" name="intent" value="logout" />
            <button type="submit" className="admin-sidebar__logout">
              Sign out
            </button>
          </Form>
        </div>
      </aside>

      {/* Main Warm Cream Workspace */}
      <main className="admin-workspace" id="admin-overview">
        <header className="admin-topbar">
          <div>
            <h1>Admin Dashboard</h1>
            <p className="admin-topbar__subtitle">
              Overview &amp; Catalogue Operations
            </p>
          </div>

          <div className="admin-topbar__actions">
            <div className="admin-topbar__search">
              <label htmlFor="admin-topbar-search-input" className="sr-only">
                Search products
              </label>
              <input
                id="admin-topbar-search-input"
                type="search"
                placeholder="Search products, slugs..."
                value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
              />
            </div>

            <span className="admin-topbar__status">
              <span className="admin-topbar__status-dot" aria-hidden="true" />
              All systems operational
            </span>

            <Button
              type="button"
              variant="primary"
              className="admin-topbar__create"
              disabled={isCreating}
              onClick={() => {
                clearSavedNotice();
                setEditingProductId(null);
                setIsCreating(true);
              }}
            >
              + Create Product
            </Button>
          </div>
        </header>

        <div className="admin-security-strip">
          <LockIcon />
          <span>
            <strong>Session Protected:</strong> Authenticated administrator
            session &bull; Cookie-backed API access
          </span>
        </div>

        {savedNotice && (
          <p className="admin-products__success" role="status">
            {savedNotice === "deleted"
              ? "Product archived from active catalogue."
              : savedNotice === "stock"
                ? "Inventory stock updated successfully."
                : `Product ${savedNotice === "created" ? "created" : "updated"} successfully.`}
          </p>
        )}
        {actionData?.error &&
          (actionData.intent === "logout" ||
            actionData.intent === "delete" ||
            actionData.intent === "updateStock") && (
            <p className="admin-products__alert" role="alert">
              {actionData.error}
            </p>
          )}
        {data.error && (
          <p className="admin-products__alert" role="alert">
            {data.error}
          </p>
        )}

        {/* 4 KPI Summary Cards (100% Real Catalogue Metrics) */}
        <section className="admin-kpi-grid" aria-label="Catalogue metrics">
          <article className="admin-kpi-card">
            <p className="admin-kpi-card__label">Total Products</p>
            <p className="admin-kpi-card__value">{data.pagination.total}</p>
            <p className="admin-kpi-card__meta">
              {activeCount} active &bull; {draftCount} draft
            </p>
          </article>

          <article className="admin-kpi-card">
            <p className="admin-kpi-card__label">Active Catalogue</p>
            <p className="admin-kpi-card__value">{activeCount}</p>
            <div className="admin-kpi-card__bar" aria-hidden="true">
              <span
                style={{
                  width: `${
                    data.products.length > 0
                      ? Math.round((activeCount / data.products.length) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
            <p className="admin-kpi-card__meta">
              {archivedCount} archived entries
            </p>
          </article>

          <article className="admin-kpi-card">
            <p className="admin-kpi-card__label">Inventory Tracked</p>
            <p className="admin-kpi-card__value">
              {stockedProducts.length > 0
                ? `${inStockCount}/${stockedProducts.length}`
                : "—"}
            </p>
            <p className="admin-kpi-card__meta">
              {stockedProducts.length > 0
                ? `${inStockCount} in stock • ${lowStockProducts.length} low • ${outOfStockProducts.length} out`
                : "Set stock counts per product"}
            </p>
          </article>

          <article className="admin-kpi-card">
            <p className="admin-kpi-card__label">Purchase-Ready</p>
            <p className="admin-kpi-card__value">
              {data.products.length > 0
                ? `${Math.round((completeCount / data.products.length) * 100)}%`
                : "0%"}
            </p>
            <p className="admin-kpi-card__meta">
              {completeCount} complete &bull;{" "}
              {data.products.length - completeCount} coming soon
            </p>
          </article>
        </section>

        {(isCreating || selectedProduct) && (
          <ProductEditor
            key={selectedProduct?.id ?? "new-product"}
            product={selectedProduct}
            onClose={() => {
              setIsCreating(false);
              setEditingProductId(null);
            }}
          />
        )}

        {/* 2-Column Main Content: Catalogue Table + Category/Stock Overview */}
        <div className="admin-main-grid" id="admin-catalog-section">
          <section
            className="admin-panel admin-panel--table"
            aria-labelledby="admin-catalog-title"
          >
            <div className="admin-panel__header">
              <div>
                <h2 id="admin-catalog-title">Products &amp; Inventory</h2>
                <p className="admin-panel__subtitle">
                  {data.pagination.total}{" "}
                  {data.pagination.total === 1 ? "product" : "products"} in
                  catalogue
                </p>
              </div>

              <div className="admin-panel__filters">
                <label htmlFor="admin-category-filter" className="sr-only">
                  Filter by category
                </label>
                <select
                  id="admin-category-filter"
                  className="admin-category-select"
                  value={categoryFilter}
                  onChange={(event) =>
                    setCategoryFilter(
                      event.currentTarget.value as "all" | CategorySlug,
                    )
                  }
                >
                  <option value="all">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.slug} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>

                <div
                  className="admin-filter-tabs"
                  role="tablist"
                  aria-label="Filter by status"
                >
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "active", label: "Active" },
                      { id: "draft", label: "Draft" },
                      { id: "archived", label: "Archived" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={statusFilter === tab.id}
                      className="admin-filter-tab"
                      data-active={statusFilter === tab.id}
                      onClick={() => setStatusFilter(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {visibleProducts.length === 0 ? (
              <div className="admin-products__empty" role="status">
                <h3>
                  {search || statusFilter !== "all"
                    ? "No products found"
                    : "No products yet"}
                </h3>
                <p>
                  {search || statusFilter !== "all"
                    ? "Try adjusting your search query or status filter."
                    : "Create a catalogue entry when verified product information is available."}
                </p>
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Status</th>
                      <th>Stock</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleProducts.map((product) => {
                      const price = product.salePrice ?? product.price;
                      const image = product.images?.[0];
                      const categoryName = categories.find(
                        ({ slug }) => slug === product.category.slug,
                      )?.name;

                      return (
                        <tr key={product.id}>
                          <td>
                            <div className="admin-table__product">
                              <div className="admin-table__thumb">
                                {image ? (
                                  <img
                                    src={image.url}
                                    alt={image.altText}
                                    loading="lazy"
                                  />
                                ) : (
                                  <span aria-hidden="true">—</span>
                                )}
                              </div>
                              <div>
                                <p className="admin-table__name">
                                  {product.name}
                                </p>
                                <p className="admin-table__slug">
                                  /{product.slug}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td>{categoryName ?? product.category.slug}</td>
                          <td className="admin-table__price">
                            {price ? formatMoney(price) : "Not set"}
                          </td>
                          <td>
                            <span
                              className="admin-product-card__status"
                              data-status={product.status}
                            >
                              {product.status}
                            </span>
                          </td>
                          <td>
                            {stockEditProductId === product.id ? (
                              <Form
                                method="post"
                                className="admin-stock-inline"
                                onSubmit={() => setStockEditProductId(null)}
                              >
                                <input
                                  type="hidden"
                                  name="intent"
                                  value="updateStock"
                                />
                                <input
                                  type="hidden"
                                  name="productId"
                                  value={product.id}
                                />
                                <input
                                  type="number"
                                  name="stockQuantity"
                                  min={0}
                                  step={1}
                                  defaultValue={product.stockQuantity ?? ""}
                                  placeholder="Qty"
                                  aria-label={`Stock quantity for ${product.name}`}
                                  className="admin-stock-inline__input"
                                />
                                <button
                                  type="submit"
                                  className="admin-table__action-btn"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  className="admin-products__text-button"
                                  onClick={() => setStockEditProductId(null)}
                                >
                                  Cancel
                                </button>
                              </Form>
                            ) : (
                              <div className="admin-stock-cell">
                                <span
                                  className="admin-stock-badge"
                                  data-tone={
                                    getStockBadge(product.stockQuantity).tone
                                  }
                                >
                                  {getStockBadge(product.stockQuantity).label}
                                </span>
                                <button
                                  type="button"
                                  className="admin-stock-cell__edit"
                                  onClick={() =>
                                    setStockEditProductId(product.id)
                                  }
                                >
                                  Adjust
                                </button>
                              </div>
                            )}
                          </td>
                          <td>
                            <div className="admin-table__actions">
                              <button
                                type="button"
                                className="admin-table__action-btn"
                                onClick={() => {
                                  clearSavedNotice();
                                  setIsCreating(false);
                                  setEditingProductId(product.id);
                                }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="admin-table__action-btn admin-table__action-btn--danger"
                                onClick={() => setConfirmDeleteProduct(product)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {data.pagination.totalPages > 1 && (
              <nav
                className="admin-products__pagination"
                aria-label="Product pages"
              >
                {data.pagination.page > 1 && (
                  <Link
                    to={`/admin/products?page=${data.pagination.page - 1}`}
                    className="admin-products__page-link"
                  >
                    Previous
                  </Link>
                )}
                <span>
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </span>
                {data.pagination.page < data.pagination.totalPages && (
                  <Link
                    to={`/admin/products?page=${data.pagination.page + 1}`}
                    className="admin-products__page-link"
                  >
                    Next
                  </Link>
                )}
              </nav>
            )}
          </section>

          <aside className="admin-side-panels">
            <section
              className="admin-panel"
              aria-labelledby="admin-category-breakdown-title"
            >
              <h2 id="admin-category-breakdown-title">Category Breakdown</h2>
              <ul className="admin-breakdown-list">
                {categories.map((category) => {
                  const count = data.products.filter(
                    (p) => p.category.slug === category.slug,
                  ).length;
                  const pct =
                    data.products.length > 0
                      ? Math.round((count / data.products.length) * 100)
                      : 0;
                  return (
                    <li key={category.slug} className="admin-breakdown-item">
                      <div className="admin-breakdown-item__top">
                        <span>{category.name}</span>
                        <span className="admin-breakdown-item__count">
                          {count} {count === 1 ? "item" : "items"}
                        </span>
                      </div>
                      <div className="admin-breakdown-item__bar">
                        <span style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section
              className="admin-panel"
              aria-labelledby="admin-quick-links-title"
            >
              <h2 id="admin-quick-links-title">Storefront Links</h2>
              <ul className="admin-quick-links">
                <li>
                  <Link to="/shop">View All Shop Products &rarr;</Link>
                </li>
                {categories.map((category) => (
                  <li key={category.slug}>
                    <Link to={`/shop/${category.slug}`}>
                      {category.name} Category &rarr;
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>
      </main>

      {confirmDeleteProduct && (
        <div
          className="admin-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-delete-title"
          onClick={() => setConfirmDeleteProduct(null)}
        >
          <div
            className="admin-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="admin-delete-title">Delete product?</h2>
            <p>
              Are you sure you want to archive{" "}
              <strong>{confirmDeleteProduct.name}</strong> (
              <code>/{confirmDeleteProduct.slug}</code>)? It will be removed
              from the active storefront catalogue.
            </p>
            <div className="admin-modal__actions">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmDeleteProduct(null)}
              >
                Cancel
              </Button>
              <Form
                method="post"
                onSubmit={() => setConfirmDeleteProduct(null)}
              >
                <input type="hidden" name="intent" value="delete" />
                <input
                  type="hidden"
                  name="productId"
                  value={confirmDeleteProduct.id}
                />
                <Button
                  type="submit"
                  variant="primary"
                  className="admin-modal__confirm-delete"
                >
                  Confirm Delete
                </Button>
              </Form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
