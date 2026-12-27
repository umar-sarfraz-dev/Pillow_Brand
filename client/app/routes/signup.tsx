import { useState } from "react";
import type { Route } from "./+types/signup";
import { motion } from "framer-motion";
import { Form, useActionData, useNavigation, useSearchParams } from "react-router";
import { LUXURY_EASE } from "../components/motion";
import { Button, Input, Link, PasswordInput } from "../components/ui";
import {
  redirectIfAuthenticated,
  submitSignupAction,
} from "../services/account.server";
import { getSafeRedirectPath } from "../utils/safe-redirect";
import "./checkout.css";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "Create Account | Pillow" },
    {
      name: "description",
      content: "Create a Pillow customer account to track your orders.",
    },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  return redirectIfAuthenticated(request);
}

export async function action({ request }: Route.ActionArgs) {
  return submitSignupAction(request);
}

export default function SignupPage() {
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const [searchParams] = useSearchParams();
  const [clientError, setClientError] = useState<string | null>(null);
  const isSubmitting = navigation.state === "submitting";
  const redirectTo = searchParams.get("redirect");
  const safeRedirect = redirectTo
    ? getSafeRedirectPath(redirectTo, "/account")
    : "/account";
  const loginHref =
    safeRedirect !== "/account"
      ? `/login?redirect=${encodeURIComponent(safeRedirect)}`
      : "/login";

  const errorMessage = clientError ?? actionData?.error;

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
              src="/images/optimized/bedsheets-lifestyle.webp"
              alt=""
              className="pillow-auth-ambient__image"
              loading="eager"
              decoding="async"
            />
            <div className="pillow-auth-ambient__content">
              <p className="pillow-auth-ambient__quote">
                Crafted for calm spaces across Pakistan.
              </p>
              <p className="pillow-auth-ambient__caption">
                PILLOW &bull; HOME &amp; LIVING
              </p>
            </div>
          </aside>

          <section
            className="pillow-checkout-form-card pillow-auth-card"
            aria-labelledby="signup-heading"
          >
          <p className="pillow-checkout-eyebrow">New Customer</p>
          <h1 id="signup-heading" className="pillow-auth-title">
            Create Account
          </h1>
          <p className="pillow-auth-subtitle">
            Save your orders and view delivery updates in one place.
          </p>

          {errorMessage && (
            <p className="pillow-checkout-alert" role="alert" aria-live="polite">
              {errorMessage}
            </p>
          )}

          <Form
            method="post"
            className="pillow-checkout-form"
            onSubmit={(event) => {
              const formData = new FormData(event.currentTarget);
              const pwd = String(formData.get("password") ?? "");
              const confirm = String(formData.get("confirmPassword") ?? "");
              if (pwd !== confirm) {
                event.preventDefault();
                setClientError("Password and confirm password do not match.");
                return;
              }
              setClientError(null);
            }}
          >
            <input type="hidden" name="redirectTo" value={safeRedirect} />
            <Input
              name="name"
              label="Full Name"
              autoComplete="name"
              placeholder="e.g. Ayesha Khan"
              required
              maxLength={120}
            />
            <Input
              name="email"
              label="Email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              placeholder="you@example.com"
              required
              maxLength={254}
            />
            <PasswordInput
              name="password"
              label="Password"
              helperText="Use 8 to 128 characters."
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
            />
            <PasswordInput
              name="confirmPassword"
              label="Confirm Password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
            />
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? "Creating account…" : "Create Account"}
            </Button>
          </Form>

          <p className="pillow-auth-switch">
            Already have an account?{" "}
            <Link to={loginHref} className="pillow-link">
              Sign in
            </Link>
          </p>
          </section>
        </motion.div>
      </div>
    </main>
  );
}
