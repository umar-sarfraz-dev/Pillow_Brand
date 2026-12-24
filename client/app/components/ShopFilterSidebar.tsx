import { useEffect, useId, useRef, useState } from "react";
import { Button, Input } from "./ui";
import { categories } from "../data/categories";
import { formatMoney } from "../utils/format-money";
import {
  countActiveProductFilters,
  isPriceRangeWithinBounds,
} from "../utils/product-filters";
import type {
  ProductFilterFacets,
  ProductFilters,
} from "../types/product-filters";
import { emptyProductFilters } from "../types/product-filters";
import "./shop-filter-sidebar.css";

type MultiFilterKey =
  | "categories"
  | "colors"
  | "sizes"
  | "sleeperPositions"
  | "lofts"
  | "materials";

interface FilterOption {
  value: string;
  count?: number;
}

interface FilterGroupProps {
  title: string;
  id: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

function FilterGroup({
  title,
  id,
  expanded,
  onToggle,
  children,
}: FilterGroupProps) {
  return (
    <section className="shop-filters__group">
      <h3
        className="shop-filters__group-heading"
        id={`${id}-heading`}
      >
        <button
          type="button"
          className="shop-filters__group-toggle"
          aria-expanded={expanded}
          aria-controls={`${id}-options`}
          onClick={onToggle}
        >
          <span>{title}</span>
          <span className="shop-filters__chevron" aria-hidden="true">
            {expanded ? "−" : "+"}
          </span>
        </button>
      </h3>
      <div
        className="shop-filters__group-content"
        id={`${id}-options`}
        aria-labelledby={`${id}-heading`}
        hidden={!expanded}
      >
        {children}
      </div>
    </section>
  );
}

interface CheckboxOptionsProps {
  name: string;
  options: readonly FilterOption[];
  selected: readonly string[];
  onToggle: (value: string, checked: boolean) => void;
}

function CheckboxOptions({
  name,
  options,
  selected,
  onToggle,
}: CheckboxOptionsProps) {
  return (
    <ul className="shop-filters__options">
      {options.map((option) => {
        const checked = selected.includes(option.value);
        const id = `${name}-${option.value
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")}`;

        return (
          <li key={option.value}>
            <label className="shop-filters__option" htmlFor={id}>
              <input
                id={id}
                type="checkbox"
                checked={checked}
                disabled={option.count === 0 && !checked}
                onChange={(event) =>
                  onToggle(option.value, event.currentTarget.checked)
                }
              />
              <span className="shop-filters__option-label">
                {option.value}
              </span>
              {option.count !== undefined && (
                <span className="shop-filters__option-count">
                  {option.count}
                </span>
              )}
            </label>
          </li>
        );
      })}
    </ul>
  );
}

function parsePriceInput(value: string): number | undefined | null {
  if (value === "") return undefined;
  if (!/^(?:0|[1-9]\d*)(?:\.\d{0,2})?$/.test(value)) return null;

  const [wholeText, fractionText = ""] = value.split(".");
  const whole = Number(wholeText);
  const fraction = Number(fractionText.padEnd(2, "0"));
  const amountMinor = whole * 100 + fraction;

  return Number.isSafeInteger(amountMinor) ? amountMinor : null;
}

function formatPriceInput(value: number | undefined) {
  return value === undefined ? "" : (value / 100).toFixed(2);
}

export interface ShopFilterSidebarProps {
  filters: ProductFilters;
  facets: ProductFilterFacets | null;
  onChange: (filters: ProductFilters) => void;
  onReset: () => void;
}

export function ShopFilterSidebar({
  filters,
  facets,
  onChange,
  onReset,
}: ShopFilterSidebarProps) {
  const filterId = useId();
  const drawerRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [draftFilters, setDraftFilters] = useState(filters);
  const [pendingReset, setPendingReset] = useState(false);
  const [priceInput, setPriceInput] = useState({
    min: formatPriceInput(filters.minPriceMinor),
    max: formatPriceInput(filters.maxPriceMinor),
  });
  const [priceError, setPriceError] = useState("");
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    {
      category: true,
      color: true,
      size: true,
      sleeperPosition: true,
      loft: true,
      material: true,
      price: true,
    },
  );

  const activeFilters = countActiveProductFilters(filters);
  const shownFilters = mobileOpen ? draftFilters : filters;

  useEffect(() => {
    if (!mobileOpen) {
      setDraftFilters(filters);
      setPriceInput({
        min: formatPriceInput(filters.minPriceMinor),
        max: formatPriceInput(filters.maxPriceMinor),
      });
      setPriceError("");
      setPendingReset(false);
    }
  }, [filters, mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) {
      if (wasOpenRef.current) triggerRef.current?.focus();
      wasOpenRef.current = false;
      return;
    }

    wasOpenRef.current = true;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    drawerRef.current
      ?.querySelector<HTMLElement>(
        "button:not(:disabled), input:not(:disabled), [href]",
      )
      ?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        return;
      }

      if (event.key !== "Tab" || !drawerRef.current) return;
      const focusable = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>(
          "button:not(:disabled), input:not(:disabled), [href]",
        ),
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        event.preventDefault();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen]);

  function commitFilters(next: ProductFilters) {
    setPendingReset(false);
    if (mobileOpen) {
      setDraftFilters(next);
    } else {
      onChange(next);
    }
  }

  function toggleGroup(key: string) {
    setExpandedGroups((current) => ({
      ...current,
      [key]: !current[key],
    }));
  }

  function toggleValues(
    key: MultiFilterKey,
    value: string,
    checked: boolean,
  ) {
    const currentValues = shownFilters[key] as readonly string[];
    const nextValues = checked
      ? [...currentValues, value]
      : currentValues.filter((entry) => entry !== value);
    const next = {
      ...shownFilters,
      [key]: nextValues,
    } as ProductFilters;
    commitFilters(next);
  }

  function handlePriceInput(kind: "min" | "max", value: string) {
    const priceFacet = facets?.price;
    const nextInput = { ...priceInput, [kind]: value };
    setPriceInput(nextInput);
    const minPriceMinor = parsePriceInput(nextInput.min);
    const maxPriceMinor = parsePriceInput(nextInput.max);

    if (minPriceMinor === null || maxPriceMinor === null) {
      setPriceError("Enter a valid price with up to two decimal places.");
      return;
    }
    if (
      minPriceMinor !== undefined &&
      maxPriceMinor !== undefined &&
      minPriceMinor > maxPriceMinor
    ) {
      setPriceError("Minimum price must not exceed maximum price.");
      return;
    }
    if (
      priceFacet &&
      !isPriceRangeWithinBounds(
        minPriceMinor,
        maxPriceMinor,
        priceFacet.minPriceMinor,
        priceFacet.maxPriceMinor,
      )
    ) {
      setPriceError("Price must be within the available product range.");
      return;
    }

    setPriceError("");
    commitFilters({
      ...shownFilters,
      ...(minPriceMinor !== undefined || maxPriceMinor !== undefined
        ? { currency: priceFacet?.currency }
        : { currency: undefined }),
      ...(minPriceMinor !== undefined ? { minPriceMinor } : {}),
      ...(minPriceMinor === undefined ? { minPriceMinor: undefined } : {}),
      ...(maxPriceMinor !== undefined ? { maxPriceMinor } : {}),
      ...(maxPriceMinor === undefined ? { maxPriceMinor: undefined } : {}),
    });
  }

  function handleRangeChange(kind: "min" | "max", value: number) {
    const priceFacet = facets?.price;
    if (!priceFacet) return;
    const currentMinimum =
      shownFilters.minPriceMinor ?? priceFacet.minPriceMinor;
    const currentMaximum =
      shownFilters.maxPriceMinor ?? priceFacet.maxPriceMinor;
    const nextMinimum =
      kind === "min" ? Math.min(value, currentMaximum) : currentMinimum;
    const nextMaximum =
      kind === "max" ? Math.max(value, currentMinimum) : currentMaximum;
    const nextFilters: ProductFilters = {
      ...shownFilters,
      currency: priceFacet.currency,
      minPriceMinor:
        nextMinimum === priceFacet.minPriceMinor ? undefined : nextMinimum,
      maxPriceMinor:
        nextMaximum === priceFacet.maxPriceMinor ? undefined : nextMaximum,
    };

    setPriceInput({
      min: formatPriceInput(nextFilters.minPriceMinor),
      max: formatPriceInput(nextFilters.maxPriceMinor),
    });
    setPriceError("");
    commitFilters(nextFilters);
  }

  function handleOpen() {
    setDraftFilters(filters);
    setPendingReset(false);
    setPriceError("");
    setMobileOpen(true);
  }

  function handleClose() {
    setMobileOpen(false);
  }

  function handleClearAll() {
    if (mobileOpen) {
      setDraftFilters(emptyProductFilters);
      setPriceInput({ min: "", max: "" });
      setPriceError("");
      setPendingReset(true);
      return;
    }
    onReset();
  }

  function handleApply() {
    if (priceError) return;
    if (pendingReset) {
      onReset();
    } else {
      onChange(draftFilters);
    }
    setMobileOpen(false);
  }

  function renderGroup(
    key: MultiFilterKey,
    title: string,
    options: readonly FilterOption[],
  ) {
    const selected = shownFilters[key] as readonly string[];
    const availableOptions = options.filter(
      (option) =>
        option.count === undefined ||
        option.count > 0 ||
        selected.includes(option.value),
    );
    if (availableOptions.length === 0) return null;

    const id = `${filterId}-${key}`;
    return (
      <FilterGroup
        key={key}
        title={title}
        id={id}
        expanded={expandedGroups[key] ?? true}
        onToggle={() => toggleGroup(key)}
      >
        <CheckboxOptions
          name={id}
          options={availableOptions}
          selected={selected}
          onToggle={(value, checked) => toggleValues(key, value, checked)}
        />
      </FilterGroup>
    );
  }

  const categoryOptions = categories.map((category) => ({
    value: category.name,
    count:
      facets?.categories.find((option) => option.value === category.slug)?.count,
    slug: category.slug,
  }));
  const priceMinimum =
    shownFilters.minPriceMinor ?? facets?.price?.minPriceMinor ?? 0;
  const priceMaximum =
    shownFilters.maxPriceMinor ?? facets?.price?.maxPriceMinor ?? 0;
  const hasPriceRange = Boolean(
    facets?.price &&
      facets.price.minPriceMinor < facets.price.maxPriceMinor,
  );

  return (
    <div className="shop-filters">
      <button
        ref={triggerRef}
        type="button"
        className="pillow-button pillow-button--outline shop-filters__trigger"
        aria-expanded={mobileOpen}
        aria-controls={`${filterId}-panel`}
        onClick={handleOpen}
      >
        Filters
        {activeFilters > 0 && (
          <span
            className="shop-filters__active-count"
            aria-label={`${activeFilters} active filter${activeFilters === 1 ? "" : "s"}`}
          >
            {activeFilters}
          </span>
        )}
      </button>

      <button
        type="button"
        className="shop-filters__backdrop"
        aria-label="Close filters"
        aria-hidden={!mobileOpen}
        data-open={mobileOpen}
        tabIndex={-1}
        onClick={handleClose}
      />

      <aside
        ref={drawerRef}
        id={`${filterId}-panel`}
        className="shop-filters__panel"
        data-open={mobileOpen}
        role={mobileOpen ? "dialog" : "complementary"}
        aria-modal={mobileOpen ? true : undefined}
        aria-labelledby={`${filterId}-title`}
      >
        <div className="shop-filters__header">
          <h2 id={`${filterId}-title`}>Filters</h2>
          {activeFilters > 0 && (
            <button
              type="button"
              className="shop-filters__clear-desktop"
              onClick={handleClearAll}
            >
              Clear All
            </button>
          )}
          <button
            type="button"
            className="shop-filters__close"
            aria-label="Close filters"
            onClick={handleClose}
          >
            <span aria-hidden="true">&times;</span>
          </button>
        </div>

        <div className="shop-filters__body">
          <FilterGroup
            title="Category"
            id={`${filterId}-category`}
            expanded={expandedGroups.category ?? true}
            onToggle={() => toggleGroup("category")}
          >
            <ul className="shop-filters__options">
              {categoryOptions.map(({ value, count, slug }) => {
                const checked = shownFilters.categories.includes(slug);
                const id = `${filterId}-category-${slug}`;
                return (
                  <li key={slug}>
                    <label className="shop-filters__option" htmlFor={id}>
                      <input
                        id={id}
                        type="checkbox"
                        checked={checked}
                        disabled={count === 0 && !checked}
                        onChange={(event) =>
                          toggleValues(
                            "categories",
                            slug,
                            event.currentTarget.checked,
                          )
                        }
                      />
                      <span className="shop-filters__option-label">
                        {value}
                      </span>
                      {count !== undefined && (
                        <span className="shop-filters__option-count">
                          {count}
                        </span>
                      )}
                    </label>
                  </li>
                );
              })}
            </ul>
          </FilterGroup>

          {renderGroup("colors", "Color", facets?.colors ?? [])}
          {renderGroup("sizes", "Size", facets?.sizes ?? [])}
          {renderGroup(
            "sleeperPositions",
            "Sleeper Position",
            facets?.sleeperPositions ?? [],
          )}
          {renderGroup("lofts", "Loft / Firmness", facets?.lofts ?? [])}
          {renderGroup(
            "materials",
            "Material / Finish",
            facets?.materials ?? [],
          )}

          {facets?.price && (
            <FilterGroup
              title="Price"
              id={`${filterId}-price`}
              expanded={expandedGroups.price ?? true}
              onToggle={() => toggleGroup("price")}
            >
              <div className="shop-filters__price">
                <div className="shop-filters__price-inputs">
                  <Input
                    id={`${filterId}-minimum-price`}
                    label="Minimum price"
                    type="number"
                    min={facets.price.minPriceMinor / 100}
                    max={facets.price.maxPriceMinor / 100}
                    step="0.01"
                    inputMode="decimal"
                    value={priceInput.min}
                    aria-invalid={priceError ? true : undefined}
                    aria-describedby={
                      priceError ? `${filterId}-price-error` : undefined
                    }
                    onChange={(event) =>
                      handlePriceInput("min", event.currentTarget.value)
                    }
                  />
                  <Input
                    id={`${filterId}-maximum-price`}
                    label="Maximum price"
                    type="number"
                    min={facets.price.minPriceMinor / 100}
                    max={facets.price.maxPriceMinor / 100}
                    step="0.01"
                    inputMode="decimal"
                    value={priceInput.max}
                    aria-invalid={priceError ? true : undefined}
                    aria-describedby={
                      priceError ? `${filterId}-price-error` : undefined
                    }
                    onChange={(event) =>
                      handlePriceInput("max", event.currentTarget.value)
                    }
                  />
                </div>
                {priceError && (
                  <p className="shop-filters__price-error" role="alert">
                    <span id={`${filterId}-price-error`}>
                      {priceError}
                    </span>
                  </p>
                )}
                <p className="shop-filters__price-range">
                  {formatMoney({
                    amountMinor: facets.price.minPriceMinor,
                    currency: facets.price.currency,
                  })}
                  <span aria-hidden="true"> — </span>
                  {formatMoney({
                    amountMinor: facets.price.maxPriceMinor,
                    currency: facets.price.currency,
                  })}
                </p>
                {hasPriceRange && (
                  <div className="shop-filters__range">
                    <label className="sr-only" htmlFor={`${filterId}-min-range`}>
                      Minimum price range
                    </label>
                    <input
                      id={`${filterId}-min-range`}
                      type="range"
                      min={facets.price.minPriceMinor}
                      max={facets.price.maxPriceMinor}
                      step="1"
                      value={priceMinimum}
                      aria-valuetext={formatMoney({
                        amountMinor: priceMinimum,
                        currency: facets.price.currency,
                      })}
                      onChange={(event) =>
                        handleRangeChange(
                          "min",
                          Number(event.currentTarget.value),
                        )
                      }
                    />
                    <label className="sr-only" htmlFor={`${filterId}-max-range`}>
                      Maximum price range
                    </label>
                    <input
                      id={`${filterId}-max-range`}
                      type="range"
                      min={facets.price.minPriceMinor}
                      max={facets.price.maxPriceMinor}
                      step="1"
                      value={priceMaximum}
                      aria-valuetext={formatMoney({
                        amountMinor: priceMaximum,
                        currency: facets.price.currency,
                      })}
                      onChange={(event) =>
                        handleRangeChange(
                          "max",
                          Number(event.currentTarget.value),
                        )
                      }
                    />
                  </div>
                )}
              </div>
            </FilterGroup>
          )}
        </div>

        <div className="shop-filters__mobile-actions">
          <Button
            type="button"
            variant="outline"
            onClick={handleClearAll}
            disabled={
              countActiveProductFilters(draftFilters) === 0 && !pendingReset
            }
          >
            Clear All
          </Button>
          <Button type="button" onClick={handleApply} disabled={!!priceError}>
            Apply
          </Button>
        </div>
      </aside>
    </div>
  );
}
