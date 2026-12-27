import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
} from "react-router";

import type { Route } from "./+types/root";
import { StorefrontLayout } from "./components";
import {
  PageTransition,
  PillowMotionConfig,
  SmoothScroll,
} from "./components/motion";
import { getApiBaseUrl } from "./services/product-api.server";
import { CartProvider } from "./utils/cart";
import "./app.css";

export async function loader({ request }: Route.LoaderArgs) {
  const cookie = request.headers.get("cookie") ?? "";
  if (!cookie.includes("pillow_session=")) {
    return { userRole: null as string | null };
  }

  try {
    const response = await fetch(`${getApiBaseUrl()}/api/auth/me`, {
      headers: { cookie },
    });
    if (!response.ok) {
      return { userRole: null as string | null };
    }
    const data = (await response.json().catch(() => null)) as {
      user?: { role?: string };
    } | null;
    return { userRole: data?.user?.role ?? null };
  } catch {
    return { userRole: null as string | null };
  }
}

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App({ loaderData }: Route.ComponentProps) {
  const location = useLocation();
  return (
    <PillowMotionConfig>
      <SmoothScroll>
        <CartProvider userRole={loaderData?.userRole ?? null}>
          <StorefrontLayout>
            <PageTransition routeKey={location.pathname}>
              <Outlet />
            </PageTransition>
          </StorefrontLayout>
        </CartProvider>
      </SmoothScroll>
    </PillowMotionConfig>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Oops!";
  let details = "An unexpected error occurred.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error";
    details =
      error.status === 404
        ? "The requested page could not be found."
        : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
