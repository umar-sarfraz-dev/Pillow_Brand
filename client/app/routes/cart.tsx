import type { Route } from "./+types/cart";
import { Button, Link } from "../components/ui";
import { useCart } from "../utils/cart";
import { formatMoney } from "../utils/format-money";
import "./checkout.css";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "Your Cart | Pillow" },
    { name: "description", content: "Review your selected Pillow home textiles before checkout." },
  ];
}

export default function CartPage() {
  const {
    items,
    itemCount,
    subtotalMinor,
    currency,
    isAdmin,
    updateQuantity,
    removeItem,
  } = useCart();

  return (
    <main className="pillow-checkout-page">
      <div className="pillow-checkout-shell">
        <header className="pillow-checkout-header">
          <p className="pillow-checkout-eyebrow">Shopping Bag</p>
          <h1>Your Cart ({itemCount})</h1>
        </header>

        {isAdmin ? (
          <section className="pillow-empty-card" aria-label="Admin restriction">
            <h2>Administrator Mode Active</h2>
            <p>
              Administrator accounts cannot add items to cart or place customer
              orders. Open the Admin Portal or sign out to test customer
              checkout.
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
            <h2>Your cart is currently empty</h2>
            <p>
              Explore our collection of pillows, pillow covers, and bedsheets to
              add items to your bag.
            </p>
            <Link to="/shop" className="pillow-btn pillow-btn--primary">
              Browse Catalogue
            </Link>
          </section>
        ) : (
          <div className="pillow-checkout-grid">
            <ul className="pillow-cart-list" aria-label="Cart items">
              {items.map((item) => (
                <li key={item.key} className="pillow-cart-item">
                  <div className="pillow-cart-item__media">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt={item.name} loading="lazy" />
                    ) : null}
                  </div>

                  <div>
                    <Link
                      to={`/products/${item.slug}`}
                      className="pillow-cart-item__title"
                    >
                      {item.name}
                    </Link>
                    {item.variantLabel && (
                      <p className="pillow-cart-item__meta">{item.variantLabel}</p>
                    )}
                    <p className="pillow-cart-item__meta">
                      {formatMoney({
                        amountMinor: item.unitPriceMinor,
                        currency: item.currency,
                      })}{" "}
                      each
                    </p>
                  </div>

                  <div className="pillow-cart-item__controls">
                    <div
                      className="pillow-qty-stepper"
                      aria-label={`Quantity for ${item.name}`}
                    >
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${item.name}`}
                        onClick={() => updateQuantity(item.key, item.quantity - 1)}
                      >
                        &minus;
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${item.name}`}
                        disabled={item.quantity >= 99}
                        onClick={() => updateQuantity(item.key, item.quantity + 1)}
                      >
                        +
                      </button>
                    </div>

                    <strong>
                      {formatMoney({
                        amountMinor: item.unitPriceMinor * item.quantity,
                        currency: item.currency,
                      })}
                    </strong>

                    <button
                      type="button"
                      className="pillow-cart-item__remove"
                      onClick={() => removeItem(item.key)}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <aside className="pillow-summary-card" aria-label="Order summary">
              <h2>Order Summary</h2>
              <div className="pillow-summary-row">
                <span>Items ({itemCount})</span>
                <span>{formatMoney({ amountMinor: subtotalMinor, currency })}</span>
              </div>
              <div className="pillow-summary-row">
                <span>Payment</span>
                <span>Cash on Delivery</span>
              </div>
              <div className="pillow-summary-row pillow-summary-row--total">
                <span>Subtotal</span>
                <span>{formatMoney({ amountMinor: subtotalMinor, currency })}</span>
              </div>
              <p className="pillow-summary-note">
                Final prices and availability are verified on the server when
                you place your order.
              </p>
              <Link
                to="/checkout"
                className="pillow-btn pillow-btn--primary"
                style={{ width: "100%", textAlign: "center", display: "block" }}
              >
                Proceed to Checkout
              </Link>
              <div style={{ marginTop: "0.75rem", textAlign: "center" }}>
                <Link to="/shop" className="pillow-cart-item__remove">
                  Continue Shopping
                </Link>
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
