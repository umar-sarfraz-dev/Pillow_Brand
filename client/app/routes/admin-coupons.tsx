import { useEffect, useState } from "react";
import type { Route } from "./+types/admin-coupons";
import {
  Form,
  Link,
  useActionData,
  useNavigation,
  useSearchParams,
} from "react-router";
import { Button, Input, Select } from "../components/ui";
import {
  loadAdminCouponsPage,
  submitAdminCouponAction,
} from "../services/admin-coupons.server";
import { formatMoney } from "../utils/format-money";
import "./admin-products.css";

export function meta(_args: Route.MetaArgs) {
  return [{ title: "Discounts & Coupons | Pillow Admin" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return loadAdminCouponsPage(request);
}

export async function action({ request }: Route.ActionArgs) {
  return submitAdminCouponAction(request);
}

export default function AdminCouponsPage({ loaderData }: Route.ComponentProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";
  const savedNotice = searchParams.get("saved");

  useEffect(() => {
    if (savedNotice === "created") {
      setIsCreating(false);
    }
  }, [savedNotice]);

  if (loaderData.mode === "error") {
    return (
      <main className="admin-products-page admin-products-page--auth">
        <section className="admin-login-card" role="alert">
          <h1>Coupons unavailable</h1>
          <p>{loaderData.error}</p>
          <Link to="/admin/products" className="pillow-btn pillow-btn--primary">
            Back to Products
          </Link>
        </section>
      </main>
    );
  }

  const activeCoupons = loaderData.coupons.filter((c) => c.active).length;
  const totalUses = loaderData.coupons.reduce((sum, c) => sum + c.usedCount, 0);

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
          <Link to="/admin/orders" className="admin-sidebar__link">
            <span>Orders</span>
          </Link>
          <Link to="/admin/categories" className="admin-sidebar__link">
            <span>Categories</span>
          </Link>
          <Link
            to="/admin/coupons"
            className="admin-sidebar__link"
            data-active="true"
          >
            <span>Discounts &amp; Coupons</span>
            <span className="admin-sidebar__badge">
              {loaderData.coupons.length}
            </span>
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
            <h1>Discounts &amp; Coupons</h1>
            <p className="admin-topbar__subtitle">
              Create server-validated promo codes for checkout
            </p>
          </div>

          <div className="admin-topbar__actions">
            <Button
              type="button"
              variant="primary"
              disabled={isCreating}
              onClick={() => {
                if (searchParams.has("saved")) {
                  setSearchParams({}, { replace: true });
                }
                setIsCreating(true);
              }}
            >
              + Create Coupon
            </Button>
          </div>
        </header>

        {savedNotice && (
          <p className="admin-products__notice" role="status">
            Coupon {savedNotice} successfully.
          </p>
        )}

        {actionData?.error && (
          <p className="admin-products__alert" role="alert">
            {actionData.error}
          </p>
        )}

        <section className="admin-kpi-grid" aria-label="Coupon summary">
          <article className="admin-kpi-card">
            <p className="admin-kpi-card__label">Total Coupons</p>
            <p className="admin-kpi-card__value">{loaderData.coupons.length}</p>
          </article>
          <article className="admin-kpi-card">
            <p className="admin-kpi-card__label">Active</p>
            <p className="admin-kpi-card__value">{activeCoupons}</p>
          </article>
          <article className="admin-kpi-card">
            <p className="admin-kpi-card__label">Total Redemptions</p>
            <p className="admin-kpi-card__value">{totalUses}</p>
          </article>
        </section>

        {isCreating && (
          <section className="admin-panel" style={{ marginBottom: "1.5rem" }}>
            <div className="admin-panel__header">
              <h2>Create Promo Code</h2>
              <button
                type="button"
                className="admin-table__action-btn"
                onClick={() => setIsCreating(false)}
              >
                Close
              </button>
            </div>

            <Form method="post" className="admin-product-form">
              <input type="hidden" name="intent" value="create" />
              <div className="admin-product-form__row">
                <Input
                  name="code"
                  label="Promo Code"
                  required
                  minLength={3}
                  maxLength={32}
                  placeholder="e.g. WELCOME10"
                />
                <Select
                  name="discountType"
                  label="Discount Type"
                  defaultValue="percentage"
                  options={[
                    { value: "percentage", label: "Percentage (%)" },
                    { value: "fixed", label: "Fixed Amount (PKR)" },
                  ]}
                />
              </div>

              <div className="admin-product-form__row">
                <Input
                  name="discountValue"
                  label="Discount Value (% or PKR)"
                  type="number"
                  required
                  min={1}
                  placeholder="e.g. 10 for 10% or 200 for PKR 200"
                />
                <Input
                  name="minOrderPkr"
                  label="Minimum Order (PKR, optional)"
                  type="number"
                  min={0}
                  defaultValue="0"
                />
              </div>

              <div className="admin-product-form__row">
                <Input
                  name="maxUses"
                  label="Max Uses (optional)"
                  type="number"
                  min={1}
                  placeholder="Unlimited if blank"
                />
                <Input
                  name="expiresAt"
                  label="Expiry Date (optional)"
                  type="date"
                />
              </div>

              <Button type="submit" variant="primary" disabled={isSubmitting}>
                {isSubmitting ? "Creating..." : "Create Coupon"}
              </Button>
            </Form>
          </section>
        )}

        <section className="admin-panel admin-panel--table">
          <div className="admin-panel__header">
            <h2>Promo Codes ({loaderData.coupons.length})</h2>
          </div>

          {loaderData.coupons.length === 0 ? (
            <p style={{ padding: "1rem 0" }}>
              No promo codes created yet.
            </p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Discount</th>
                    <th>Min Order</th>
                    <th>Uses</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loaderData.coupons.map((coupon) => (
                    <tr key={coupon.id}>
                      <td>
                        <strong>
                          <code>{coupon.code}</code>
                        </strong>
                      </td>
                      <td>
                        {coupon.discountType === "percentage"
                          ? `${coupon.discountValue}%`
                          : formatMoney({
                              amountMinor: coupon.discountValue,
                              currency: "PKR",
                            })}
                      </td>
                      <td>
                        {coupon.minOrderMinor > 0
                          ? formatMoney({
                              amountMinor: coupon.minOrderMinor,
                              currency: "PKR",
                            })
                          : "None"}
                      </td>
                      <td>
                        {coupon.usedCount}
                        {coupon.maxUses ? ` / ${coupon.maxUses}` : ""}
                      </td>
                      <td>
                        <span className="admin-status-pill">
                          {coupon.active ? "Active" : "Paused"}
                        </span>
                      </td>
                      <td>
                        <div className="admin-table__actions">
                          <Form method="post">
                            <input type="hidden" name="intent" value="toggle" />
                            <input
                              type="hidden"
                              name="couponId"
                              value={coupon.id}
                            />
                            <input
                              type="hidden"
                              name="nextActive"
                              value={String(!coupon.active)}
                            />
                            <button type="submit" className="admin-table__action-btn">
                              {coupon.active ? "Pause" : "Activate"}
                            </button>
                          </Form>
                          <Form method="post">
                            <input type="hidden" name="intent" value="delete" />
                            <input
                              type="hidden"
                              name="couponId"
                              value={coupon.id}
                            />
                            <button
                              type="submit"
                              className="admin-table__action-btn admin-table__action-btn--danger"
                            >
                              Delete
                            </button>
                          </Form>
                        </div>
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
