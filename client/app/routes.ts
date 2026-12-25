import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("shop", "routes/shop.tsx"),
  route("shop/:categorySlug", "routes/category.tsx"),
  route("products/:slug", "routes/product.tsx"),
  route("about", "routes/about.tsx"),
  route("contact", "routes/contact.tsx"),
  route("faqs", "routes/faqs.tsx"),
  route("shipping-policy", "routes/shipping-policy.tsx"),
  route("returns-policy", "routes/returns-policy.tsx"),
  route("sitemap.xml", "routes/sitemap.ts"),
  route("cart", "routes/cart.tsx"),
  route("checkout", "routes/checkout.tsx"),
  route("orders/:orderNumber", "routes/order-confirmation.tsx"),
  route("account", "routes/account.tsx"),
  route("admin", "routes/admin-index.tsx"),
  route("admin/products", "routes/admin-products.tsx"),
  route("admin/orders", "routes/admin-orders.tsx"),
  route("admin/categories", "routes/admin-categories.tsx"),
  route("admin/coupons", "routes/admin-coupons.tsx"),
] satisfies RouteConfig;
