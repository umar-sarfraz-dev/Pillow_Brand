import { useState } from "react";
import type { Route } from "./+types/checkout";
import { Form, redirect, useActionData, useFetcher, useNavigation } from "react-router";
import { Button, Input, Link, Textarea } from "../components/ui";
import { createOrderOnApi, validateCouponOnApi } from "../services/orders.server";
import { useCart } from "../utils/cart";
import { formatMoney } from "../utils/format-money";
import "./checkout.css";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "Checkout | Pillow" },
    { name: "description", content: "Complete your Pillow Cash on Delivery order." },
  ];
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const intent = String(formData.get("intent") ?? "placeOrder");

  if (intent === "applyCoupon") {
    const code = String(formData.get("couponCode") ?? "").trim().toUpperCase();
    const subtotalMinor = Number(formData.get("subtotalMinor") ?? "0");
    if (!code) {
      return { couponResult: { ok: false as const, error: "Enter a promo code." } };
    }
    const check = await validateCouponOnApi(code, subtotalMinor);
    return { couponResult: check };
  }

  const fullName = String(formData.get("fullName") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  const couponCode = String(formData.get("couponCode") ?? "").trim().toUpperCase();
  const rawCart = String(formData.get("cartItems") ?? "[]");

  let items: Array<{ slug: string; variantId?: string; quantity: number }> = [];
  try {
    const parsed = JSON.parse(rawCart);
    if (Array.isArray(parsed)) {
      items = parsed
        .filter(
          (entry): entry is { slug: string; variantId?: string; quantity: number } =>
            typeof entry === "object" &&
            entry !== null &&
            typeof entry.slug === "string" &&
            typeof entry.quantity === "number",
        )
        .map((entry) => ({
          slug: entry.slug,
          ...(typeof entry.variantId === "string" && entry.variantId
            ? { variantId: entry.variantId }
            : {}),
          quantity: entry.quantity,
        }));
    }
  } catch {
    items = [];
  }

  if (items.length === 0) {
    return { error: "Your cart is empty. Add an item before checking out." };
  }

  const result = await createOrderOnApi(
    {
      customer: {
        fullName,
        phone,
        ...(email ? { email } : {}),
        address,
        city,
        ...(notes ? { notes } : {}),
      },
      items,
      ...(couponCode ? { couponCode } : {}),
    },
    fetch,
    request.headers.get("cookie") ?? undefined,
  );

  if (!result.ok) {
    return { error: result.error };
  }

  const tokenQuery = result.viewToken
    ? `&token=${encodeURIComponent(result.viewToken)}`
    : "";
  return redirect(
    `/orders/${encodeURIComponent(result.order.orderNumber)}?placed=1${tokenQuery}`,
  );
}

export default function CheckoutPage() {
  const { items, itemCount, subtotalMinor, currency, isAdmin } = useCart();
  const actionData = useActionData<typeof action>();
  const couponFetcher = useFetcher<typeof action>();
  const [couponInput, setCouponInput] = useState("");
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  const appliedCoupon =
    couponFetcher.data &&
    "couponResult" in couponFetcher.data &&
    couponFetcher.data.couponResult?.ok
      ? couponFetcher.data.couponResult
      : null;
  const couponError =
    couponFetcher.data &&
    "couponResult" in couponFetcher.data &&
    couponFetcher.data.couponResult &&
    !couponFetcher.data.couponResult.ok
      ? couponFetcher.data.couponResult.error
      : null;
  const discountMinor = appliedCoupon?.discountMinor ?? 0;
  const finalTotalMinor = Math.max(0, subtotalMinor - discountMinor);

  const serializedCart = JSON.stringify(
    items.map((item) => ({
      slug: item.slug,
      ...(item.variantId ? { variantId: item.variantId } : {}),
      quantity: item.quantity,
    })),
  );

  return (
    <main className="pillow-checkout-page">
      <div className="pillow-checkout-shell">
        <header className="pillow-checkout-header">
          <p className="pillow-checkout-eyebrow">Checkout</p>
          <h1>Delivery &amp; Payment</h1>
        </header>

        {isAdmin ? (
          <section className="pillow-empty-card" aria-label="Admin restriction">
            <h2>Administrator Mode Active</h2>
            <p>
              Administrator accounts cannot place customer orders. Return to the
              Admin Portal or sign out first to place an order as a customer.
            </p>
            <Link
              to="/admin/products"
              className="pillow-btn pillow-btn--primary"
            >
              Open Admin Portal
            </Link>
          </section>
        ) : items.length === 0 ? (
          <section className="pillow-empty-card" aria-label="Empty cart">
            <h2>Your cart is empty</h2>
            <p>Add products to your cart before proceeding to checkout.</p>
            <Link to="/shop" className="pillow-btn pillow-btn--primary">
              Browse Catalogue
            </Link>
          </section>
        ) : (
          <div className="pillow-checkout-grid">
            <section
              className="pillow-checkout-form-card"
              aria-labelledby="checkout-form-heading"
            >
              <h2 id="checkout-form-heading">Customer &amp; Delivery Details</h2>
              <p className="pillow-summary-note" style={{ marginTop: "-0.5rem" }}>
                Checking out as a guest? You can also{" "}
                <Link to="/login?redirect=/checkout" className="pillow-link">
                  sign in
                </Link>{" "}
                or{" "}
                <Link to="/signup?redirect=/checkout" className="pillow-link">
                  create an account
                </Link>{" "}
                to save this order to your history.
              </p>

              {actionData && "error" in actionData && actionData.error && (
                <p className="pillow-checkout-alert" role="alert">
                  {actionData.error}
                </p>
              )}

              <Form method="post" className="pillow-checkout-form">
                <input type="hidden" name="cartItems" value={serializedCart} />

                <div className="pillow-checkout-form__row">
                  <Input
                    name="fullName"
                    label="Full Name"
                    required
                    minLength={2}
                    maxLength={120}
                    placeholder="e.g. Ayesha Khan"
                  />
                  <Input
                    name="phone"
                    label="Phone Number"
                    type="tel"
                    required
                    minLength={7}
                    maxLength={30}
                    placeholder="e.g. 0300-1234567"
                  />
                </div>

                <div className="pillow-checkout-form__row">
                  <Input
                    name="email"
                    label="Email (optional)"
                    type="email"
                    maxLength={254}
                    placeholder="you@example.com"
                  />
                  <Input
                    name="city"
                    label="City"
                    required
                    minLength={2}
                    maxLength={80}
                    placeholder="e.g. Lahore, Karachi, Islamabad"
                  />
                </div>

                <Textarea
                  name="address"
                  label="Complete Delivery Address"
                  required
                  minLength={5}
                  maxLength={300}
                  rows={3}
                  placeholder="House / Apartment no., street, sector or block"
                />

                <Textarea
                  name="notes"
                  label="Delivery Notes (optional)"
                  maxLength={500}
                  rows={2}
                  placeholder="Landmark or preferred delivery timing"
                />

                <div
                  style={{
                    display: "flex",
                    gap: "0.6rem",
                    alignItems: "flex-end",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ flex: "1 1 220px" }}>
                    <Input
                      name="couponCode"
                      label="Promo / Coupon Code (optional)"
                      maxLength={32}
                      placeholder="e.g. WELCOME10"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.currentTarget.value)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={couponFetcher.state === "submitting" || !couponInput.trim()}
                    onClick={() => {
                      const fd = new FormData();
                      fd.set("intent", "applyCoupon");
                      fd.set("couponCode", couponInput.trim().toUpperCase());
                      fd.set("subtotalMinor", String(subtotalMinor));
                      couponFetcher.submit(fd, { method: "post" });
                    }}
                  >
                    {couponFetcher.state === "submitting" ? "Checking..." : "Apply"}
                  </Button>
                </div>

                {couponError && (
                  <p className="pillow-checkout-alert" role="alert">
                    {couponError}
                  </p>
                )}
                {appliedCoupon && (
                  <p
                    className="pillow-cod-box"
                    role="status"
                    style={{ margin: 0 }}
                  >
                    Promo <strong>{appliedCoupon.code}</strong> applied: &minus;
                    {formatMoney({
                      amountMinor: appliedCoupon.discountMinor,
                      currency,
                    })}
                  </p>
                )}

                <div className="pillow-cod-box">
                  <strong>Payment Method: Cash on Delivery (COD)</strong>
                  <p>
                    Pay in cash when your order arrives at your doorstep across
                    Pakistan.
                  </p>
                </div>

                <Button type="submit" variant="primary" disabled={isSubmitting}>
                  {isSubmitting ? "Placing Order..." : "Place Order (Cash on Delivery)"}
                </Button>
              </Form>
            </section>

            <aside className="pillow-summary-card" aria-label="Order summary">
              <h2>Order Summary ({itemCount})</h2>
              {items.map((item) => (
                <div key={item.key} className="pillow-summary-row">
                  <span>
                    {item.name} &times; {item.quantity}
                  </span>
                  <span>
                    {formatMoney({
                      amountMinor: item.unitPriceMinor * item.quantity,
                      currency: item.currency,
                    })}
                  </span>
                </div>
              ))}
              <div className="pillow-summary-row">
                <span>Shipping</span>
                <span>Calculated / Confirmed</span>
              </div>
              {discountMinor > 0 && appliedCoupon && (
                <div className="pillow-summary-row">
                  <span>Discount ({appliedCoupon.code})</span>
                  <span>
                    &minus;{formatMoney({ amountMinor: discountMinor, currency })}
                  </span>
                </div>
              )}
              <div className="pillow-summary-row pillow-summary-row--total">
                <span>Total</span>
                <span>{formatMoney({ amountMinor: finalTotalMinor, currency })}</span>
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
