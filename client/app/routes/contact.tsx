import type { Route } from "./+types/contact";
import { Link } from "../components/ui";
import "./info-page.css";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "Contact & Support | Pillow" },
    {
      name: "description",
      content: "Get in touch with Pillow customer support for order inquiries, delivery updates, and product questions.",
    },
  ];
}

export default function ContactPage() {
  return (
    <main className="pillow-info-page">
      <div className="pillow-info-shell">
        <header className="pillow-info-header">
          <p className="pillow-info-eyebrow">Support</p>
          <h1>Contact &amp; Customer Care</h1>
          <p className="pillow-info-lead">
            Have a question about an order, sizing, or Cash on Delivery across
            Pakistan? Here is how to reach us.
          </p>
        </header>

        <div className="pillow-info-sections">
          <section className="pillow-info-card">
            <h2>Order &amp; Delivery Inquiries</h2>
            <p>
              When contacting support about an existing order, please keep your
              order reference number (for example, <code>PLW-YYYYMMDD-XXXXXX</code>)
              and phone number ready so our team can assist you faster.
            </p>
          </section>

          <section className="pillow-info-card">
            <h2>Helpful Links</h2>
            <ul>
              <li>
                <Link to="/login">Sign in</Link> or{" "}
                <Link to="/signup">Create an account</Link> to view your Order History
              </li>
              <li>
                <Link to="/shipping-policy">Shipping &amp; Cash on Delivery Policy</Link>
              </li>
              <li>
                <Link to="/returns-policy">Returns &amp; Refunds Policy</Link>
              </li>
              <li>
                <Link to="/faqs">Frequently Asked Questions</Link>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
