import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import { Link } from "./ui";
import { useCart } from "../utils/cart";

const primaryNavigationLinks = [
  { label: "Shop", to: "/shop" },
  { label: "Pillows", to: "/shop/pillows" },
  { label: "Pillow Covers", to: "/shop/pillow-covers" },
  { label: "Bedding", to: "/shop/bedsheets" },
  { label: "Our Story", to: "/#about" },
  { label: "Reviews", to: "/#reviews" },
];

function SearchIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7.5" />
      <path d="m20 20-3.8-3.8" />
    </svg>
  );
}

function AccountIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="9" cy="20" r="1.4" />
      <circle cx="18" cy="20" r="1.4" />
      <path d="M2.5 3.5h2.7l2.2 11.2a1.5 1.5 0 0 0 1.5 1.2h8.8a1.5 1.5 0 0 0 1.4-1.1l1.6-6.8H6" />
    </svg>
  );
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {open ? (
        <>
          <path d="M6 6 18 18" />
          <path d="M18 6 6 18" />
        </>
      ) : (
        <>
          <path d="M4 7h16" />
          <path d="M4 12h16" />
          <path d="M4 17h16" />
        </>
      )}
    </svg>
  );
}

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const { itemCount, isAdmin, userRole } = useCart();
  const accountHref = isAdmin
    ? "/admin/products"
    : userRole
      ? "/account"
      : "/login";
  const accountLabel = isAdmin
    ? "Admin Portal"
    : userRole
      ? "My Account"
      : "Sign In";
  const navigate = useNavigate();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = searchValue.trim();
    setSearchOpen(false);
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : "/shop");
  }

  useEffect(() => {
    if (!menuOpen) return;

    const mediaQuery = window.matchMedia("(min-width: 62rem)");
    function handleResize(event: MediaQueryListEvent) {
      if (event.matches) {
        setMenuOpen(false);
      }
    }

    mediaQuery.addEventListener("change", handleResize);
    return () => mediaQuery.removeEventListener("change", handleResize);
  }, [menuOpen]);

  function closeMenu() {
    if (menuOpen) {
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && menuOpen) {
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    }
  }

  return (
    <div className="storefront-chrome">
      <div className="storefront-announcement">
        <p className="storefront-announcement__text">
          <span aria-hidden="true">✨ </span>
          HANDCRAFTED HOME TEXTILES &bull; CASH ON DELIVERY ACROSS PAKISTAN
          &bull; PILLOW STUDIO
        </p>
      </div>

      <header className="storefront-header" onKeyDown={handleKeyDown}>
        <div className="storefront-header__inner">
          <Link to="/" className="storefront-header__brand">
            Pillow
          </Link>

          <nav
            className="storefront-header__navigation"
            id="primary-navigation"
            aria-label="Main navigation"
            data-open={menuOpen}
          >
            <ul className="storefront-header__nav-list">
              {primaryNavigationLinks.map(({ label, to }) => (
                <li key={to}>
                  <Link
                    to={to}
                    className="storefront-header__nav-link"
                    onClick={closeMenu}
                  >
                    {label}
                  </Link>
                </li>
              ))}
              <li className="storefront-header__mobile-cta-item">
                <Link
                  to="/shop/pillows"
                  className="storefront-header__pill-cta"
                  onClick={closeMenu}
                >
                  Find Your Pillow
                </Link>
              </li>
            </ul>
          </nav>

          <div className="storefront-header__actions">
            <button
              type="button"
              className="storefront-header__icon-button"
              aria-label={searchOpen ? "Close search" : "Search catalog"}
              aria-expanded={searchOpen}
              aria-controls="header-search-bar"
              title="Search catalog"
              onClick={() => setSearchOpen((open) => !open)}
            >
              <SearchIcon />
            </button>

            <Link
              to={accountHref}
              className="storefront-header__icon-button"
              aria-label={accountLabel}
              title={accountLabel}
            >
              <AccountIcon />
            </Link>

            {!isAdmin && (
              <Link
                to="/cart"
                className="storefront-header__icon-button storefront-header__cart-btn"
                aria-label={`Cart (${itemCount} ${itemCount === 1 ? "item" : "items"})`}
                title="View cart"
              >
                <CartIcon />
                {itemCount > 0 && (
                  <span className="storefront-header__cart-badge" aria-hidden="true">
                    {itemCount}
                  </span>
                )}
              </Link>
            )}

            <Link
              to="/shop/pillows"
              className="storefront-header__pill-cta storefront-header__desktop-cta"
            >
              Find Your Pillow
            </Link>

            <button
              ref={menuButtonRef}
              className="storefront-header__menu-toggle"
              type="button"
              aria-controls="primary-navigation"
              aria-expanded={menuOpen}
              aria-label={
                menuOpen ? "Close navigation menu" : "Open navigation menu"
              }
              onClick={() => setMenuOpen((open) => !open)}
            >
              <MenuIcon open={menuOpen} />
            </button>
          </div>
        </div>

        {searchOpen && (
          <form
            id="header-search-bar"
            role="search"
            className="storefront-header__search-bar"
            onSubmit={handleSearchSubmit}
          >
            <label htmlFor="header-search-input" className="sr-only">
              Search pillows, covers, and bedsheets
            </label>
            <input
              ref={searchInputRef}
              id="header-search-input"
              type="search"
              className="storefront-header__search-input"
              placeholder="Search pillows, pillow covers, bedsheets..."
              value={searchValue}
              onChange={(event) => setSearchValue(event.currentTarget.value)}
            />
            <button type="submit" className="storefront-header__pill-cta">
              Search
            </button>
          </form>
        )}
      </header>
    </div>
  );
}
