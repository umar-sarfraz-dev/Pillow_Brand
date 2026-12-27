import type { Route } from "./+types/account";
import { Form } from "react-router";
import { Button, Link } from "../components/ui";
import {
  loadAccountPage,
  submitAccountLogoutAction,
} from "../services/account.server";
import { formatMoney } from "../utils/format-money";
import "./checkout.css";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "My Account | Pillow" },
    {
      name: "description",
      content: "View your Pillow customer profile and order history.",
    },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  return loadAccountPage(request);
}

export async function action({ request }: Route.ActionArgs) {
  return submitAccountLogoutAction(request);
}

export default function AccountPage({ loaderData }: Route.ComponentProps) {
  const { user, orders } = loaderData;

  if (user.role === "admin") {
    return (
      <main className="pillow-checkout-page">
        <div className="pillow-checkout-shell">
          <header className="pillow-checkout-header">
            <p className="pillow-checkout-eyebrow">Administrator Session</p>
            <h1>Signed in as {user.name}</h1>
            <p className="pillow-cart-item__meta">{user.email}</p>
          </header>

          <section className="pillow-checkout-form-card">
            <h2>Admin Portal Access</h2>
            <p className="pillow-cart-item__meta" style={{ marginBottom: "1.25rem" }}>
              Administrator accounts are restricted from placing customer orders.
              Use the Admin Portal to manage products, orders, categories, and
              coupons, or sign out to shop as a customer.
            </p>
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
              <Link to="/admin/products" className="pillow-btn pillow-btn--primary">
                Open Admin Portal
              </Link>
              <Form method="post">
                <Button type="submit" variant="outline">
                  Sign Out
                </Button>
              </Form>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="pillow-checkout-page">
      <div className="pillow-checkout-shell">
        <header
          className="pillow-checkout-header"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: "1rem",
            flexWrap: "wrap",
          }}
        >
          <div>
            <p className="pillow-checkout-eyebrow">Customer Account</p>
            <h1>Welcome, {user.name}</h1>
            <p className="pillow-cart-item__meta">{user.email}</p>
          </div>
          <Form method="post">
            <Button type="submit" variant="outline">
              Sign Out
            </Button>
          </Form>
        </header>

        <section className="pillow-checkout-form-card">
          <h2>Order History ({orders.length})</h2>
          {orders.length === 0 ? (
            <div style={{ marginTop: "1rem" }}>
              <p className="pillow-cart-item__meta">
                No orders linked to your account yet.
              </p>
              <Link
                to="/shop"
                className="pillow-btn pillow-btn--primary"
                style={{ marginTop: "0.75rem", display: "inline-block" }}
              >
                Browse Catalogue
              </Link>
            </div>
          ) : (
            <ul className="pillow-cart-list" style={{ marginTop: "1rem" }}>
              {orders.map((order) => (
                <li key={order.orderNumber} className="pillow-cart-item">
                  <div>
                    <Link
                      to={`/orders/${order.orderNumber}`}
                      className="pillow-cart-item__title"
                    >
                      {order.orderNumber}
                    </Link>
                    <p className="pillow-cart-item__meta">
                      {order.items.reduce((s, i) => s + i.quantity, 0)} item(s)
                      &bull; {order.fulfilmentStatus} &bull; Cash on Delivery
                    </p>
                  </div>
                  <div className="pillow-cart-item__controls">
                    <strong>
                      {formatMoney({
                        amountMinor: order.totalMinor,
                        currency: order.currency,
                      })}
                    </strong>
                    <Link
                      to={`/orders/${order.orderNumber}`}
                      className="pillow-cart-item__remove"
                    >
                      View Details
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
