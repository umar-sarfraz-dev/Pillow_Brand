import { Link } from "./ui";

const navigationLinks = [
  { label: "Home", to: "/" },
  { label: "Shop", to: "/#categories" },
  { label: "About", to: "/#about" },
  { label: "Contact", to: "/#contact" },
];

export function Footer() {
  return (
    <footer className="storefront-footer" id="contact">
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
          className="storefront-footer__note"
          aria-labelledby="footer-note-heading"
        >
          <h2 id="footer-note-heading">Home &amp; Living</h2>
          <p>Home textiles for the everyday spaces you call your own.</p>
        </section>
      </div>
    </footer>
  );
}
