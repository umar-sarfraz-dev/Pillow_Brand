import type { Route } from "./+types/login";
import { motion } from "framer-motion";
import { Form, useActionData, useNavigation, useSearchParams } from "react-router";
import { LUXURY_EASE } from "../components/motion";
import { Button, Input, Link, PasswordInput } from "../components/ui";
import {
  redirectIfAuthenticated,
  submitLoginAction,
} from "../services/account.server";
import { getSafeRedirectPath } from "../utils/safe-redirect";
import "./checkout.css";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "Sign In | Pillow" },
    {
      name: "description",
      content: "Sign in to your Pillow account to view your orders.",
    },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  return redirectIfAuthenticated(request);
}

export async function action({ request }: Route.ActionArgs) {
  return submitLoginAction(request);
}

export default function LoginPage() {
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const [searchParams] = useSearchParams();
  const isSubmitting = navigation.state === "submitting";
  const redirectTo = searchParams.get("redirect");
  const safeRedirect = redirectTo
    ? getSafeRedirectPath(redirectTo, "/account")
    : "/account";
  const signupHref =
    safeRedirect !== "/account"
      ? `/signup?redirect=${encodeURIComponent(safeRedirect)}`
      : "/signup";

  return (
    <main className="pillow-checkout-page">
      <div className="pillow-auth-shell">
        <motion.div
          className="pillow-auth-split"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: LUXURY_EASE }}
        >
          <aside className="pillow-auth-ambient" aria-hidden="true">
            <img
              src="/images/optimized/pillows-lifestyle.webp"
              alt=""
              className="pillow-auth-ambient__image"
              loading="eager"
              decoding="async"
            />
            <div className="pillow-auth-ambient__content">
              <p className="pillow-auth-ambient__quote">
                Quiet mornings begin with honest, tactile bedding.
              </p>
              <p className="pillow-auth-ambient__caption">
                PILLOW &bull; HOME &amp; LIVING
              </p>
            </div>
          </aside>

          <section
            className="pillow-checkout-form-card pillow-auth-card"
            aria-labelledby="login-heading"
          >
          <p className="pillow-checkout-eyebrow">Welcome Back</p>
          <h1 id="login-heading" className="pillow-auth-title">
            Sign In
          </h1>
          <p className="pillow-auth-subtitle">
            Access your Pillow account and order history.
          </p>

          {actionData?.error && (
            <p className="pillow-checkout-alert" role="alert" aria-live="polite">
              {actionData.error}
            </p>
          )}

          <Form method="post" className="pillow-checkout-form">
            <input type="hidden" name="redirectTo" value={safeRedirect} />
            <Input
              name="email"
              label="Email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              placeholder="you@example.com"
              required
            />
            <PasswordInput
              name="password"
              label="Password"
              autoComplete="current-password"
              minLength={8}
              maxLength={128}
              required
            />
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? "Signing in…" : "Sign In"}
            </Button>
          </Form>

          <p className="pillow-auth-switch">
            Don&rsquo;t have an account?{" "}
            <Link to={signupHref} className="pillow-link">
              Create an account
            </Link>
          </p>
          </section>
        </motion.div>
      </div>
    </main>
  );
}
