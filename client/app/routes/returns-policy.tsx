import type { Route } from "./+types/returns-policy";
import { Link } from "../components/ui";
import "./info-page.css";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "Returns & Refunds Policy | Pillow" },
    {
      name: "description",
      content: "Guidelines for reporting damaged items, exchanges, and returns at Pillow.",
    },
  ];
}

export default function ReturnsPolicyPage() {
  return (
    <main className="pillow-info-page">
      <div className="pillow-info-shell">
        <header className="pillow-info-header">
          <p className="pillow-info-eyebrow">Policies</p>
          <h1>Returns &amp; Refunds Policy</h1>
          <p className="pillow-info-lead">
            Our commitment to fair, clear resolution if something arrives
            damaged or incorrect.
          </p>
        </header>

        <div className="pillow-info-sections">
          <section className="pillow-info-card">
            <h2>Condition of Returned Items</h2>
            <p>
              For hygiene reasons on bedding and pillows, returned items must be
              unused, unwashed, and in their original packaging unless the item
              arrived damaged or defective.
            </p>
          </section>

          <section className="pillow-info-card">
            <h2>Reporting an Issue</h2>
            <p>
              If you receive an incorrect or damaged item, please reach out with
              your order reference number (<code>PLW-...</code>) so we can
              review and assist promptly.
            </p>
          </section>

          <section className="pillow-info-card">
            <h2>Need Assistance?</h2>
            <p>
              See our <Link to="/contact">Contact &amp; Support</Link> page or
              return to <Link to="/shop">Shop</Link>.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
