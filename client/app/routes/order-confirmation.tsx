import { useEffect } from "react";
import type { Route } from "./+types/order-confirmation";
import { useSearchParams } from "react-router";
import { Link } from "../components/ui";
import { fetchOrderByNumber } from "../services/orders.server";
import { useCart } from "../utils/cart";
import { formatMoney } from "../utils/format-money";
import "./checkout.css";

export async function loader({ params, request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token")?.trim() || undefined;
  const cookie = request.headers.get("cookie") || undefined;
  const result = await fetchOrderByNumber(params.orderNumber, {
    token,
    cookie,
  });
  if (!result.ok) {
    if (result.notFound) {
      throw new Response("Order not found", { status: 404 });
    }
    return { order: null, error: result.error };
  }
  return { order: result.order, error: null };
}

export function meta({ loaderData }: Route.MetaArgs) {
  const orderNumber = loaderData?.order?.orderNumber;
  return [
    {
      title: orderNumber ? `Order ${orderNumber} | Pillow` : "Order | Pillow",
    },
  ];
}

export default function OrderConfirmationPage({
  loaderData,
}: Route.ComponentProps) {
  const [searchParams] = useSearchParams();
  const { clearCart } = useCart();
  const justPlaced = searchParams.get("placed") === "1";

  useEffect(() => {
    if (justPlaced && loaderData.order) {
      clearCart();
    }
  }, [justPlaced, loaderData.order, clearCart]);

  if (!loaderData.order) {
    return (
      <main className="pillow-checkout-page">
        <div className="pillow-checkout-shell">
          <section className="pillow-empty-card">
            <h1>Order Unavailable</h1>
            <p>{loaderData.error ?? "We could not load this order."}</p>
            <Link to="/shop" className="pillow-btn pillow-btn--primary">
              Return to Shop
            </Link>
          </section>
        </div>
      </main>
    );
  }

  const { order } = loaderData;

  return (
    <main className="pillow-checkout-page">
      <div className="pillow-checkout-shell">
        <section className="pillow-confirmation-card">
          <span className="pillow-confirmation-badge">Order Confirmed</span>
          <h1>Thank you, {order.customer.fullName}</h1>
          <p className="pillow-summary-note">
            Order reference: <strong>{order.orderNumber}</strong> &bull; Payment:{" "}
            <strong>Cash on Delivery (Pending)</strong>
          </p>

          <div className="pillow-checkout-grid">
            <div>
              <h2>Items Ordered</h2>
              <ul className="pillow-cart-list">
                {order.items.map((item, idx) => (
                  <li key={`${item.slug}-${idx}`} className="pillow-cart-item">
                    <div className="pillow-cart-item__media">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name} />
                      ) : null}
                    </div>
                    <div>
                      <p className="pillow-cart-item__title">{item.name}</p>
                      {item.variantLabel && (
                        <p className="pillow-cart-item__meta">{item.variantLabel}</p>
                      )}
                      <p className="pillow-cart-item__meta">
                        Qty: {item.quantity} &times;{" "}
                        {formatMoney({
                          amountMinor: item.unitPriceMinor,
                          currency: item.currency,
                        })}
                      </p>
                    </div>
                    <strong>
                      {formatMoney({
                        amountMinor: item.lineTotalMinor,
                        currency: item.currency,
                      })}
                    </strong>
                  </li>
                ))}
              </ul>
            </div>

            <aside className="pillow-summary-card">
              <h2>Delivery &amp; Total</h2>
              <p className="pillow-cart-item__meta">
                <strong>{order.customer.fullName}</strong>
              </p>
              <p className="pillow-cart-item__meta">{order.customer.phone}</p>
              <p className="pillow-cart-item__meta">
                {order.customer.address}, {order.customer.city}
              </p>
              {order.customer.notes && (
                <p className="pillow-cart-item__meta">
                  Note: {order.customer.notes}
                </p>
              )}
              {order.discountMinor && order.discountMinor > 0 ? (
                <div className="pillow-summary-row">
                  <span>Discount ({order.couponCode ?? "Promo"})</span>
                  <span>
                    &minus;
                    {formatMoney({
                      amountMinor: order.discountMinor,
                      currency: order.currency,
                    })}
                  </span>
                </div>
              ) : null}
              <div className="pillow-summary-row pillow-summary-row--total">
                <span>Total (COD)</span>
                <span>
                  {formatMoney({
                    amountMinor: order.totalMinor,
                    currency: order.currency,
                  })}
                </span>
              </div>
              <Link
                to="/shop"
                className="pillow-btn pillow-btn--primary"
                style={{
                  width: "100%",
                  textAlign: "center",
                  display: "block",
                  marginTop: "1rem",
                }}
              >
                Continue Shopping
              </Link>
            </aside>
          </div>
        </section>
      </div>
    </main>
  );
}
