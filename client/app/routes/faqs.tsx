import type { Route } from "./+types/faqs";
import { Link } from "../components/ui";
import "./info-page.css";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "FAQs | Pillow" },
    {
      name: "description",
      content: "Answers to common questions about ordering, Cash on Delivery, shipping, and care at Pillow.",
    },
  ];
}

const FAQ_ITEMS = [
  {
    q: "How do I place an order?",
    a: "Open any available product, select your preferred option and quantity, click Add to Cart, and proceed to Checkout. We currently support Cash on Delivery (COD) across Pakistan.",
  },
  {
    q: "What payment methods are accepted?",
    a: "Orders are currently placed with Cash on Delivery (COD), so you pay in cash when your parcel arrives at your delivery address.",
  },
  {
    q: "Can I track or review my past orders?",
    a: "Yes. After placing an order, you receive an order reference number (PLW-...). If you sign in with a customer account using the same email, you can also view your order history from your Account page.",
  },
  {
    q: "Why do some products say 'Details coming soon'?",
    a: "We only allow purchases for products whose verified pricing and details have been published in our store. Items marked 'Details coming soon' are previews that cannot be ordered yet.",
  },
  {
    q: "How should I care for cotton pillows and bedsheets?",
    a: "Check the Care Instructions section on each product page for item-specific guidance. In general, gentle cold washing and low-heat or line drying help preserve fabric softness.",
  },
];

export default function FaqsPage() {
  return (
    <main className="pillow-info-page">
      <div className="pillow-info-shell">
        <header className="pillow-info-header">
          <p className="pillow-info-eyebrow">Help Center</p>
          <h1>Frequently Asked Questions</h1>
          <p className="pillow-info-lead">
            Clear answers on ordering, Cash on Delivery, and caring for your
            Pillow home textiles.
          </p>
        </header>

        <div className="pillow-faq-list">
          {FAQ_ITEMS.map((item) => (
            <details key={item.q} className="pillow-faq-item">
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>

        <div style={{ marginTop: "2rem" }}>
          <Link to="/shop" className="pillow-btn pillow-btn--primary">
            Back to Shop
          </Link>
        </div>
      </div>
    </main>
  );
}
