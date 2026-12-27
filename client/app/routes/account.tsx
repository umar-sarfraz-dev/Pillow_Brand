import type { Route } from "./+types/account";
import { Form, useActionData, useNavigation } from "react-router";
import { Button, Input, Link } from "../components/ui";
import {
  loadAccountPage,
  submitAccountAction,
} from "../services/account.server";
import { formatMoney } from "../utils/format-money";
import "./checkout.css";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "My Account | Pillow" },
    {
      name: "description",
      content: "Sign in or create a Pillow customer account to view your order history.",
    },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  return loadAccountPage(request);
}

export async function action({ request }: Route.ActionArgs) {
  return submitAccountAction(request);
}

export default function AccountPage({ loaderData }: Route.ComponentProps) {
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  if (loaderData.mode === "auth") {
    return (
      <main className="pillow-checkout-page">
        <div className="pillow-checkout-shell">
          <header className="pillow-checkout-header">
            <p className="pillow-checkout-eyebrow">Customer Account</p>
            <h1>Sign In or Create Account</h1>
          </header>

          <div className="pillow-checkout-grid">
            <section
              className="pillow-checkout-form-card"
              aria-labelledby="customer-login-heading"
            >
              <h2 id="customer-login-heading">Sign In</h2>
              {actionData?.intent === "login" && actionData.error && (
                <p className="pillow-checkout-alert" role="alert">
                  {actionData.error}
                </p>
              )}
              <Form method="post" className="pillow-checkout-form">
                <input type="hidden" name="intent" value="login" />
                <Input
                  name="email"
                  label="Email"
                  type="email"
                  autoComplete="username"
                  required
                />
                <Input
                  name="password"
                  label="Password"
                  type="password"
                  autoComplete="current-password"
                  minLength={8}
                  maxLength={128}
                  required
                />
                <Button type="submit" variant="primary" disabled={isSubmitting}>
                  Sign In
                </Button>
              </Form>
            </section>

            <section
              className="pillow-checkout-form-card"
              aria-labelledby="customer-register-heading"
            >
              <h2 id="customer-register-heading">Create Account</h2>
              {actionData?.intent === "register" && actionData.error && (
                <p className="pillow-checkout-alert" role="alert">
                  {actionData.error}
                </p>
              )}
              <Form method="post" className="pillow-checkout-form">
                <input type="hidden" name="intent" value="register" />
                <Input
                  name="name"
                  label="Full Name"
                  autoComplete="name"
                  required
                  maxLength={120}
                />
                <Input
                  name="email"
                  label="Email"
                  type="email"
                  autoComplete="email"
                  required
                />
                <Input
                  name="password"
                  label="Password (min 8 characters)"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                />
                <Button type="submit" variant="secondary" disabled={isSubmitting}>
                  Create Account
                </Button>
              </Form>
            </section>
          </div>
        </div>
      </main>
    );
  }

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
                <input type="hidden" name="intent" value="logout" />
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
          <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}>
            {user.role === "admin" && (
              <Link to="/admin/products" className="pillow-btn pillow-btn--primary">
                Open Admin Panel
              </Link>
            )}
            <Form method="post">
              <input type="hidden" name="intent" value="logout" />
              <Button type="submit" variant="outline">
                Sign Out
              </Button>
            </Form>
          </div>
        </header>

        <section className="pillow-checkout-form-card">
          <h2>Order History ({orders.length})</h2>
          {orders.length === 0 ? (
            <div style={{ marginTop: "1rem" }}>
              <p className="pillow-cart-item__meta">
                No orders found for {user.email} yet.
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
