import { Link } from "./ui";

const navigationLinks = [
  { label: "Home", to: "/" },
  { label: "Shop", to: "/shop" },
  { label: "About", to: "/about" },
  { label: "FAQs", to: "/faqs" },
  { label: "Contact", to: "/contact" },
];

const categoryLinks = [
  { label: "Bedsheets", to: "/shop/bedsheets" },
  { label: "Pillows", to: "/shop/pillows" },
  { label: "Pillow Covers", to: "/shop/pillow-covers" },
];

const policyLinks = [
  { label: "Shipping Policy", to: "/shipping-policy" },
  { label: "Returns & Refunds", to: "/returns-policy" },
  { label: "FAQs", to: "/faqs" },
];

export function Footer() {
  return (
    <footer className="storefront-footer" id="contact">
      <div className="storefront-footer__inner">
        <div className="storefront-footer__brand-col">
          <Link to="/" className="storefront-footer__brand">
            Pillow
          </Link>
          <p className="storefront-footer__tagline">
            Home textiles for the everyday spaces you call your own.
          </p>
        </div>

        <nav className="storefront-footer__col" aria-label="Footer navigation">
          <h2 className="storefront-footer__heading">Explore</h2>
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

        <nav className="storefront-footer__col" aria-label="Shop categories">
          <h2 className="storefront-footer__heading">Shop</h2>
          <ul className="storefront-footer__nav-list">
            {categoryLinks.map(({ label, to }) => (
              <li key={to}>
                <Link to={to} className="storefront-footer__link">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="storefront-footer__col">
          <h2 className="storefront-footer__heading">Contact &amp; Policies</h2>
          <p className="storefront-footer__contact-note">
            Customer care and studio contact details will be published here.
          </p>
          <ul className="storefront-footer__policy-list" aria-label="Policies">
            {policyLinks.map(({ label, to }) => (
              <li key={to} className="storefront-footer__policy-item">
                <Link to={to} className="storefront-footer__link">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="storefront-footer__bottom">
        <div className="storefront-footer__bottom-inner">
          <p className="storefront-footer__copyright">
            &copy; {new Date().getFullYear()} Pillow. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
