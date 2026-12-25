import type { Route } from "./+types/about";
import { Link } from "../components/ui";
import "./info-page.css";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "About Pillow | Premium Home & Living" },
    {
      name: "description",
      content:
        "Learn about Pillow — a calm, editorial home-textile brand offering bedsheets, pillows, and pillow covers in Pakistan.",
    },
  ];
}

export default function AboutPage() {
  return (
    <main className="pillow-info-page">
      <div className="pillow-info-shell">
        <header className="pillow-info-header">
          <p className="pillow-info-eyebrow">Our Story</p>
          <h1>Thoughtful textiles for everyday rest</h1>
          <p className="pillow-info-lead">
            Pillow is a home-textile store focused on calm, tactile essentials —
            bedsheets, pillows, and pillow covers designed for everyday comfort
            across Pakistan.
          </p>
        </header>

        <div className="pillow-info-sections">
          <section className="pillow-info-card">
            <h2>What we focus on</h2>
            <p>
              We keep our catalogue focused and transparent: clear product
              photography, honest material and dimension details where verified,
              and a straightforward shopping experience without clutter.
            </p>
          </section>

          <section className="pillow-info-card">
            <h2>Our core collection</h2>
            <ul>
              <li>
                <strong>Pillows:</strong> Supportive sleeping pillows crafted
                for calm, restorative rest.
              </li>
              <li>
                <strong>Pillow Covers:</strong> Soft, breathable covers sized
                for everyday bedrooms.
              </li>
              <li>
                <strong>Bedsheets:</strong> Clean, neutral bedding designed to
                pair naturally with your space.
              </li>
            </ul>
          </section>

          <section className="pillow-info-card">
            <h2>Explore the catalogue</h2>
            <p>
              Browse our current collection or check your delivery questions in
              our FAQs.
            </p>
            <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem", flexWrap: "wrap" }}>
              <Link to="/shop" className="pillow-btn pillow-btn--primary">
                Shop Collection
              </Link>
              <Link to="/faqs" className="pillow-btn pillow-btn--outline">
                Read FAQs
              </Link>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
