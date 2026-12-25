import type { Route } from "./+types/sitemap";
import { categories } from "../data/categories";
import { fetchProducts } from "../services/product-api.server";

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const origin = url.origin;

  const staticPaths = [
    "/",
    "/shop",
    ...categories.map((cat) => `/shop/${cat.slug}`),
    "/about",
    "/contact",
    "/faqs",
    "/shipping-policy",
    "/returns-policy",
  ];

  const productPaths: string[] = [];
  const result = await fetchProducts({ page: 1, limit: 100 });
  if (result.ok) {
    for (const product of result.products) {
      if (product.status === "active") {
        productPaths.push(`/products/${product.slug}`);
      }
    }
  }

  const allPaths = [...new Set([...staticPaths, ...productPaths])];
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...allPaths.map(
      (path) => `  <url><loc>${escapeXml(`${origin}${path}`)}</loc></url>`,
    ),
    "</urlset>",
  ].join("\n");

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
