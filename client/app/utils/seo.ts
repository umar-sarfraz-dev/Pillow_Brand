const DEFAULT_SITE_ORIGIN = "https://pillow-brand.vercel.app";

export function buildSeoMeta(options: {
  title: string;
  description: string;
  path: string;
  image?: string;
  type?: "website" | "product";
}) {
  const canonicalUrl = `${DEFAULT_SITE_ORIGIN}${options.path}`;
  const ogImage = options.image?.startsWith("http")
    ? options.image
    : `${DEFAULT_SITE_ORIGIN}${options.image ?? "/images/optimized/pillows-lifestyle.webp"}`;

  return [
    { title: options.title },
    { name: "description", content: options.description },
    { tagName: "link", rel: "canonical", href: canonicalUrl },
    { property: "og:title", content: options.title },
    { property: "og:description", content: options.description },
    { property: "og:url", content: canonicalUrl },
    { property: "og:type", content: options.type ?? "website" },
    { property: "og:image", content: ogImage },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: options.title },
    { name: "twitter:description", content: options.description },
    { name: "twitter:image", content: ogImage },
  ];
}
