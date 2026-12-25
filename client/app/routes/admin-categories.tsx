import { useEffect, useState } from "react";
import type { Route } from "./+types/admin-categories";
import {
  Form,
  Link,
  useActionData,
  useNavigation,
  useSearchParams,
} from "react-router";
import { Button, Input, Textarea } from "../components/ui";
import {
  loadAdminCategoriesPage,
  submitAdminCategoryAction,
  type AdminCategory,
} from "../services/admin-categories.server";
import "./admin-products.css";

export function meta(_args: Route.MetaArgs) {
  return [{ title: "Categories | Pillow Admin" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return loadAdminCategoriesPage(request);
}

export async function action({ request }: Route.ActionArgs) {
  return submitAdminCategoryAction(request);
}

export default function AdminCategoriesPage({
  loaderData,
}: Route.ComponentProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AdminCategory | null>(
    null,
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";
  const savedNotice = searchParams.get("saved");

  useEffect(() => {
    if (savedNotice === "created") {
      setIsCreating(false);
    } else if (savedNotice === "updated") {
      setEditingId(null);
    } else if (savedNotice === "deleted") {
      setConfirmDelete(null);
    }
  }, [savedNotice]);

  const clearSavedNotice = () => {
    if (!searchParams.has("saved")) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("saved");
        return next;
      },
      { replace: true },
    );
  };

  if (loaderData.mode === "error") {
    return (
      <main className="admin-products-page admin-products-page--auth">
        <section className="admin-login-card" role="alert">
          <h1>Categories unavailable</h1>
          <p>{loaderData.error}</p>
          <Link to="/admin/products" className="pillow-btn pillow-btn--primary">
            Back to Products
          </Link>
        </section>
      </main>
    );
  }

  const editingCategory = loaderData.categories.find(
    (cat) => cat.id === editingId,
  );
  const visibleCount = loaderData.categories.filter((c) => c.visible).length;
  const totalLinkedProducts = loaderData.categories.reduce(
    (sum, c) => sum + c.productCount,
    0,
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
          <Link to="/admin/orders" className="admin-sidebar__link">
            <span>Orders</span>
          </Link>
          <Link
            to="/admin/categories"
            className="admin-sidebar__link"
            data-active="true"
          >
            <span>Categories</span>
            <span className="admin-sidebar__badge">
              {loaderData.categories.length}
            </span>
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
            <h1>Category &amp; Collection Management</h1>
            <p className="admin-topbar__subtitle">
              Organize storefront collections, visibility, and sort order
            </p>
          </div>

          <div className="admin-topbar__actions">
            <Button
              type="button"
              variant="primary"
              disabled={isCreating}
              onClick={() => {
                clearSavedNotice();
                setEditingId(null);
                setIsCreating(true);
              }}
            >
              + Create Category
            </Button>
          </div>
        </header>

        {savedNotice && (
          <p className="admin-products__notice" role="status">
            {savedNotice === "deleted"
              ? "Category deleted."
              : `Category ${savedNotice === "created" ? "created" : "updated"} successfully.`}
          </p>
        )}

        {actionData?.error && (
          <p className="admin-products__alert" role="alert">
            {actionData.error}
          </p>
        )}

        <section className="admin-kpi-grid" aria-label="Category summary">
          <article className="admin-kpi-card">
            <p className="admin-kpi-card__label">Total Categories</p>
            <p className="admin-kpi-card__value">
              {loaderData.categories.length}
            </p>
          </article>
          <article className="admin-kpi-card">
            <p className="admin-kpi-card__label">Visible</p>
            <p className="admin-kpi-card__value">{visibleCount}</p>
          </article>
          <article className="admin-kpi-card">
            <p className="admin-kpi-card__label">Hidden</p>
            <p className="admin-kpi-card__value">
              {loaderData.categories.length - visibleCount}
            </p>
          </article>
          <article className="admin-kpi-card">
            <p className="admin-kpi-card__label">Linked Products</p>
            <p className="admin-kpi-card__value">{totalLinkedProducts}</p>
          </article>
        </section>

        {(isCreating || editingCategory) && (
          <section
            className="admin-panel"
            style={{ marginBottom: "1.5rem" }}
            aria-label={editingCategory ? "Edit category" : "Create category"}
          >
            <div className="admin-panel__header">
              <h2>
                {editingCategory
                  ? `Edit ${editingCategory.name}`
                  : "Create category"}
              </h2>
              <button
                type="button"
                className="admin-table__action-btn"
                onClick={() => {
                  setIsCreating(false);
                  setEditingId(null);
                }}
              >
                Close
              </button>
            </div>

            <Form
              key={editingCategory?.id ?? "new-category"}
              method="post"
              className="admin-product-form"
            >
              <input
                type="hidden"
                name="intent"
                value={editingCategory ? "update" : "create"}
              />
              {editingCategory && (
                <input
                  type="hidden"
                  name="categoryId"
                  value={editingCategory.id}
                />
              )}

              <div className="admin-product-form__row">
                <Input
                  name="name"
                  label="Category Name"
                  required
                  minLength={2}
                  maxLength={80}
                  defaultValue={editingCategory?.name ?? ""}
                  placeholder="e.g. Cushions"
                />
                <Input
                  name="slug"
                  label="Category Slug"
                  required
                  pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
                  maxLength={80}
                  defaultValue={editingCategory?.slug ?? ""}
                  placeholder="e.g. cushions"
                />
              </div>

              <div className="admin-product-form__row">
                <Input
                  name="image"
                  label="Image Path or Cloudinary URL (optional)"
                  defaultValue={editingCategory?.image ?? ""}
                  placeholder="/images/optimized/... or https://res.cloudinary.com/..."
                />
                <Input
                  name="imageAlt"
                  label="Image Alt Text (optional)"
                  defaultValue={editingCategory?.imageAlt ?? ""}
                  placeholder="Describe the category image"
                />
              </div>

              <div className="admin-product-form__row">
                <Input
                  name="sortOrder"
                  label="Sort Order"
                  type="number"
                  min={0}
                  max={9999}
                  defaultValue={String(editingCategory?.sortOrder ?? 0)}
                />
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    paddingTop: "1.5rem",
                  }}
                >
                  <input
                    type="checkbox"
                    name="visible"
                    defaultChecked={editingCategory?.visible ?? true}
                  />
                  <span>Visible on Storefront</span>
                </label>
              </div>

              <Textarea
                name="description"
                label="Description (optional)"
                rows={3}
                maxLength={500}
                defaultValue={editingCategory?.description ?? ""}
              />

              <div className="admin-product-form__actions">
                <Button type="submit" variant="primary" disabled={isSubmitting}>
                  {isSubmitting
                    ? "Saving..."
                    : editingCategory
                      ? "Save Changes"
                      : "Create Category"}
                </Button>
              </div>
            </Form>
          </section>
        )}

        <section className="admin-panel admin-panel--table">
          <div className="admin-panel__header">
            <h2>Categories ({loaderData.categories.length})</h2>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Slug</th>
                  <th>Products</th>
                  <th>Order</th>
                  <th>Visibility</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loaderData.categories.map((cat) => (
                  <tr key={cat.id}>
                    <td>
                      <div className="admin-table__product">
                        {cat.image && (
                          <img
                            src={cat.image}
                            alt={cat.imageAlt ?? cat.name}
                            className="admin-table__thumb"
                          />
                        )}
                        <strong>{cat.name}</strong>
                      </div>
                    </td>
                    <td>
                      <code>{cat.slug}</code>
                    </td>
                    <td>{cat.productCount}</td>
                    <td>{cat.sortOrder}</td>
                    <td>
                      <span className="admin-status-pill">
                        {cat.visible ? "Visible" : "Hidden"}
                      </span>
                    </td>
                    <td>
                      <div className="admin-table__actions">
                        <button
                          type="button"
                          className="admin-table__action-btn"
                          onClick={() => {
                            clearSavedNotice();
                            setIsCreating(false);
                            setEditingId(cat.id);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="admin-table__action-btn admin-table__action-btn--danger"
                          onClick={() => setConfirmDelete(cat)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {confirmDelete && (
          <div
            className="admin-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-category-title"
          >
            <div className="admin-modal">
              <h2 id="delete-category-title">
                Delete {confirmDelete.name}?
              </h2>
              <p>
                Categories with assigned products cannot be deleted until those
                products are moved or archived.
              </p>
              <div className="admin-modal__actions">
                <button
                  type="button"
                  className="admin-table__action-btn"
                  onClick={() => setConfirmDelete(null)}
                >
                  Cancel
                </button>
                <Form method="post">
                  <input type="hidden" name="intent" value="delete" />
                  <input
                    type="hidden"
                    name="categoryId"
                    value={confirmDelete.id}
                  />
                  <Button type="submit" variant="primary" disabled={isSubmitting}>
                    Confirm Delete
                  </Button>
                </Form>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
