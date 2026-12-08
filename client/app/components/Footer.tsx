import { Button, Input, Link } from "./ui";

const navigationLinks = [
  { label: "Home", to: "/" },
  { label: "Shop", to: "/shop" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

export function Footer() {
  return (
    <footer className="storefront-footer">
      <div className="storefront-footer__inner">
        <Link to="/" className="storefront-footer__brand">
          Pillow
        </Link>

        <nav aria-label="Footer navigation">
          <ul className="storefront-footer__nav-list">
            {navigationLinks.map(({ label, to }) => (
              <li key={to}>
                <Link to={to} className="storefront-footer__link">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <section
          className="storefront-footer__newsletter"
          aria-labelledby="newsletter-heading"
        >
          <h2 id="newsletter-heading">Newsletter</h2>
          <div className="storefront-footer__newsletter-controls">
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              placeholder="Your email address"
              disabled
            />
            <Button type="button" disabled>
              Sign up
            </Button>
          </div>
          <p>Preview only; sign-up is disabled.</p>
        </section>
      </div>
    </footer>
  );
}
