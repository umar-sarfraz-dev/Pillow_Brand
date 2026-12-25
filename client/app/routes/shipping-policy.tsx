import type { Route } from "./+types/shipping-policy";
import { Link } from "../components/ui";
import "./info-page.css";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "Shipping Policy | Pillow" },
    {
      name: "description",
      content: "Shipping, order confirmation, and Cash on Delivery details for Pillow orders across Pakistan.",
    },
  ];
}

export default function ShippingPolicyPage() {
  return (
    <main className="pillow-info-page">
      <div className="pillow-info-shell">
        <header className="pillow-info-header">
          <p className="pillow-info-eyebrow">Policies</p>
          <h1>Shipping &amp; Delivery Policy</h1>
          <p className="pillow-info-lead">
            How Pillow processes, confirms, and dispatches orders across
            Pakistan.
          </p>
        </header>

        <div className="pillow-info-sections">
          <section className="pillow-info-card">
            <h2>Order Confirmation</h2>
            <p>
              Every order receives a unique reference number upon checkout. Our
              team verifies stock availability and delivery details before
              confirming dispatch.
            </p>
          </section>

          <section className="pillow-info-card">
            <h2>Cash on Delivery (COD)</h2>
            <p>
              We support Cash on Delivery across Pakistan. Please provide an
              accurate phone number and complete street address so the courier
              can reach you without delay.
            </p>
          </section>

          <section className="pillow-info-card">
            <h2>Questions?</h2>
            <p>
              Visit our <Link to="/contact">Contact page</Link> or{" "}
              <Link to="/faqs">FAQs</Link> if you need help with an active
              order.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
