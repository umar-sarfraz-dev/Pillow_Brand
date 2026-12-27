const ALLOWED_REDIRECT_PATHS = new Set([
  "/account",
  "/checkout",
  "/cart",
  "/shop",
]);

export function getSafeRedirectPath(
  raw: string | null | undefined,
  fallback = "/account",
): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\")
  ) {
    return fallback;
  }
  return ALLOWED_REDIRECT_PATHS.has(trimmed) ? trimmed : fallback;
}
