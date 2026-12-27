import { Form, Link } from "react-router";

interface AdminShellProps {
  activeSection: "products" | "orders" | "categories" | "coupons";
  badgeCount?: number;
  children: React.ReactNode;
}

export function AdminShell({
  activeSection,
  badgeCount,
  children,
}: AdminShellProps) {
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
          <Link
            to="/admin/products"
            className="admin-sidebar__link"
            data-active={activeSection === "products" ? "true" : undefined}
          >
            <span>Products &amp; Inventory</span>
            {activeSection === "products" && badgeCount !== undefined && (
              <span className="admin-sidebar__badge">{badgeCount}</span>
            )}
          </Link>
          <Link
            to="/admin/orders"
            className="admin-sidebar__link"
            data-active={activeSection === "orders" ? "true" : undefined}
          >
            <span>Orders</span>
            {activeSection === "orders" && badgeCount !== undefined && (
              <span className="admin-sidebar__badge">{badgeCount}</span>
            )}
          </Link>
          <Link
            to="/admin/categories"
            className="admin-sidebar__link"
            data-active={activeSection === "categories" ? "true" : undefined}
          >
            <span>Categories</span>
            {activeSection === "categories" && badgeCount !== undefined && (
              <span className="admin-sidebar__badge">{badgeCount}</span>
            )}
          </Link>
          <Link
            to="/admin/coupons"
            className="admin-sidebar__link"
            data-active={activeSection === "coupons" ? "true" : undefined}
          >
            <span>Discounts &amp; Coupons</span>
            {activeSection === "coupons" && badgeCount !== undefined && (
              <span className="admin-sidebar__badge">{badgeCount}</span>
            )}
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

      <main className="admin-workspace">{children}</main>
    </div>
  );
}
