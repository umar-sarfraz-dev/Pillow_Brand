import { useRef, useState, type KeyboardEvent } from "react";
import { Button, Link } from "./ui";

const navigationLinks = [
  { label: "Home", to: "/" },
  { label: "Shop", to: "/#categories" },
  { label: "About", to: "/#about" },
  { label: "Contact", to: "/#contact" },
];

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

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
            {navigationLinks.map(({ label, to }) => (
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
          </ul>
        </nav>

        <div className="storefront-header__actions">
          <Button
            type="button"
            variant="outline"
            className="storefront-header__action"
            disabled
          >
            Search
          </Button>
          <Button
            type="button"
            variant="outline"
            className="storefront-header__action"
            disabled
          >
            Cart
          </Button>
          <button
            ref={menuButtonRef}
            className="pillow-button pillow-button--outline storefront-header__menu-toggle"
            type="button"
            aria-controls="primary-navigation"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
        </div>
      </div>
    </header>
  );
}
