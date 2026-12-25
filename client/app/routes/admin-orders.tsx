import { useState } from "react";
import type { Route } from "./+types/admin-orders";
import {
  Form,
  Link,
  useActionData,
  useNavigation,
  useSearchParams,
} from "react-router";
import { Button, Select } from "../components/ui";
import {
  loadAdminOrdersPage,
  submitAdminOrderAction,
} from "../services/admin-orders.server";
import { formatMoney } from "../utils/format-money";
import "./admin-products.css";

export function meta(_args: Route.MetaArgs) {
  return [{ title: "Orders | Pillow Admin" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return loadAdminOrdersPage(request);
}

export async function action({ request }: Route.ActionArgs) {
  return submitAdminOrderAction(request);
}

const FULFILMENT_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "processing", label: "Processing" },
  { value: "dispatched", label: "Dispatched" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

const PAYMENT_OPTIONS = [
  { value: "pending", label: "Pending (COD)" },
  { value: "paid", label: "Paid" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
];

export default function AdminOrdersPage({ loaderData }: Route.ComponentProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedOrderNumber, setSelectedOrderNumber] = useState<string | null>(
    null,
  );
  const [searchParams] = useSearchParams();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";
  const savedNotice = searchParams.get("saved");

  if (loaderData.mode === "error") {
    return (
      <main className="admin-products-page admin-products-page--auth">
        <section className="admin-login-card" role="alert">
          <h1>Orders unavailable</h1>
          <p>{loaderData.error}</p>
          <Link to="/admin/products" className="pillow-btn pillow-btn--primary">
            Back to Products
          </Link>
        </section>
      </main>
    );
  }

  const visibleOrders = loaderData.orders.filter((order) => {
    const matchesStatus =
      statusFilter === "all" || order.fulfilmentStatus === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      order.orderNumber.toLowerCase().includes(q) ||
      order.customer.fullName.toLowerCase().includes(q) ||
      order.customer.phone.toLowerCase().includes(q) ||
      order.customer.city.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const selectedOrder = loaderData.orders.find(
    (o) => o.orderNumber === selectedOrderNumber,
  );

  return (
    <div className="admin-portal">
      <aside className="admin-sidebar" aria-label="Admin navigation">
        <div className="admin-sidebar__brand">
          <div>
            <p className="admin-sidebar__title">Pillow</p>
            <p className="admin-sidebar__subtitle">Admin Portal</p>
          </div>
        </div>

        <nav className="admin-sidebar__nav">
          <Link to="/admin/products" className="admin-sidebar__link">
            <span>Products &amp; Inventory</span>
          </Link>
          <Link
            to="/admin/orders"
            className="admin-sidebar__link"
            data-active="true"
          >
            <span>Orders</span>
            <span className="admin-sidebar__badge">
              {loaderData.summary.totalOrders}
            </span>
          </Link>
          <Link to="/admin/categories" className="admin-sidebar__link">
            <span>Categories</span>
          </Link>
          <Link to="/admin/coupons" className="admin-sidebar__link">
            <span>Discounts &amp; Coupons</span>
          </Link>
          <Link to="/shop" className="admin-sidebar__link">
            <span>Storefront</span>
          </Link>
        </nav>

        <div className="admin-sidebar__footer">
          <div className="admin-sidebar__session">
            <p className="admin-sidebar__session-title">Administrator</p>
            <span className="admin-sidebar__session-pill">Session Active</span>
          </div>
          <Form method="post">
            <input type="hidden" name="intent" value="logout" />
            <button type="submit" className="admin-sidebar__logout">
              Sign out
            </button>
          </Form>
        </div>
      </aside>

      <main className="admin-workspace">
        <header className="admin-topbar">
          <div>
            <h1>Orders Management</h1>
            <p className="admin-topbar__subtitle">
              Track customer COD orders, delivery addresses, and fulfilment status
            </p>
          </div>

          <div className="admin-topbar__actions">
            <div className="admin-topbar__search">
              <label htmlFor="admin-orders-search" className="sr-only">
                Search orders
              </label>
              <input
                id="admin-orders-search"
                type="search"
                placeholder="Search order #, name, phone, city..."
                value={search}
                onChange={(e) => setSearch(e.currentTarget.value)}
              />
            </div>
          </div>
        </header>

        {savedNotice === "updated" && (
          <p className="admin-products__notice" role="status">
            Order status updated successfully.
          </p>
        )}

        {actionData?.error && (
          <p className="admin-products__alert" role="alert">
            {actionData.error}
          </p>
        )}

        <section className="admin-kpi-grid" aria-label="Order summary">
          <article className="admin-kpi-card">
            <p className="admin-kpi-card__label">Total Orders</p>
            <p className="admin-kpi-card__value">
              {loaderData.summary.totalOrders}
            </p>
          </article>
          <article className="admin-kpi-card">
            <p className="admin-kpi-card__label">Pending Fulfilment</p>
            <p className="admin-kpi-card__value">
              {loaderData.summary.pendingCount}
            </p>
          </article>
          <article className="admin-kpi-card">
            <p className="admin-kpi-card__label">Delivered</p>
            <p className="admin-kpi-card__value">
              {loaderData.summary.completedCount}
            </p>
          </article>
          <article className="admin-kpi-card">
            <p className="admin-kpi-card__label">Order Value (Active)</p>
            <p className="admin-kpi-card__value">
              {formatMoney({
                amountMinor: loaderData.summary.totalValueMinor,
                currency: loaderData.summary.currency,
              })}
            </p>
          </article>
        </section>

        {selectedOrder && (
          <section
            className="admin-panel"
            style={{ marginBottom: "1.5rem" }}
            aria-label={`Order ${selectedOrder.orderNumber}`}
          >
            <div className="admin-panel__header">
              <div>
                <h2>Order {selectedOrder.orderNumber}</h2>
                <p className="admin-panel__subtitle">
                  {selectedOrder.customer.fullName} &bull;{" "}
                  {selectedOrder.customer.phone} &bull;{" "}
                  {selectedOrder.customer.city}
                </p>
              </div>
              <button
                type="button"
                className="admin-table__action-btn"
                onClick={() => setSelectedOrderNumber(null)}
              >
                Close
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gap: "1.25rem",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              }}
            >
              <div>
                <h3>Delivery Details</h3>
                <p>{selectedOrder.customer.address}</p>
                <p>{selectedOrder.customer.city}</p>
                {selectedOrder.customer.email && (
                  <p>{selectedOrder.customer.email}</p>
                )}
                {selectedOrder.customer.notes && (
                  <p>Note: {selectedOrder.customer.notes}</p>
                )}
              </div>

              <div>
                <h3>Line Items</h3>
                <ul>
                  {selectedOrder.items.map((item, idx) => (
                    <li key={`${item.slug}-${idx}`}>
                      {item.name}
                      {item.variantLabel ? ` (${item.variantLabel})` : ""} &times;{" "}
                      {item.quantity} &mdash;{" "}
                      {formatMoney({
                        amountMinor: item.lineTotalMinor,
                        currency: item.currency,
                      })}
                    </li>
                  ))}
                </ul>
                <p>
                  <strong>
                    Total:{" "}
                    {formatMoney({
                      amountMinor: selectedOrder.totalMinor,
                      currency: selectedOrder.currency,
                    })}
                  </strong>
                </p>
              </div>

              <Form method="post" className="admin-product-form">
                <input type="hidden" name="intent" value="updateStatus" />
                <input
                  type="hidden"
                  name="orderNumber"
                  value={selectedOrder.orderNumber}
                />
                <Select
                  name="fulfilmentStatus"
                  label="Fulfilment Status"
                  defaultValue={selectedOrder.fulfilmentStatus}
                  options={FULFILMENT_OPTIONS}
                />
                <Select
                  name="paymentStatus"
                  label="Payment Status"
                  defaultValue={selectedOrder.paymentStatus}
                  options={PAYMENT_OPTIONS}
                />
                <Button type="submit" variant="primary" disabled={isSubmitting}>
                  {isSubmitting ? "Saving..." : "Update Order Status"}
                </Button>
              </Form>
            </div>
          </section>
        )}

        <section className="admin-panel admin-panel--table">
          <div className="admin-panel__header">
            <div>
              <h2>Customer Orders ({visibleOrders.length})</h2>
            </div>
            <div className="admin-filters">
              <label htmlFor="order-status-filter" className="sr-only">
                Filter by status
              </label>
              <select
                id="order-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.currentTarget.value)}
              >
                <option value="all">All Statuses</option>
                {FULFILMENT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {visibleOrders.length === 0 ? (
            <p style={{ padding: "1rem 0" }}>
              No orders match the current filter.
            </p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Customer</th>
                    <th>City</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Fulfilment</th>
                    <th>Payment</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleOrders.map((order) => (
                    <tr key={order.orderNumber}>
                      <td>
                        <strong>{order.orderNumber}</strong>
                      </td>
                      <td>
                        <div>{order.customer.fullName}</div>
                        <small>{order.customer.phone}</small>
                      </td>
                      <td>{order.customer.city}</td>
                      <td>{order.items.reduce((s, i) => s + i.quantity, 0)}</td>
                      <td>
                        {formatMoney({
                          amountMinor: order.totalMinor,
                          currency: order.currency,
                        })}
                      </td>
                      <td>
                        <span className="admin-status-pill">
                          {order.fulfilmentStatus}
                        </span>
                      </td>
                      <td>
                        <span className="admin-status-pill">
                          {order.paymentStatus}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="admin-table__action-btn"
                          onClick={() =>
                            setSelectedOrderNumber(order.orderNumber)
                          }
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
