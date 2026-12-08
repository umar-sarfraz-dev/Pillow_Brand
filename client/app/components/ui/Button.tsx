import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary" | "outline";

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  isLoading?: boolean;
}

export function Button({
  variant = "primary",
  type = "button",
  disabled,
  isLoading = false,
  className,
  children,
  "aria-busy": ariaBusy,
  ...props
}: ButtonProps) {
  const classes = ["pillow-button", `pillow-button--${variant}`, className]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      {...props}
      type={type}
      className={classes}
      disabled={disabled || isLoading}
      aria-busy={isLoading || ariaBusy}
    >
      {isLoading && (
        <span className="pillow-button__spinner" aria-hidden="true" />
      )}
      {children}
    </button>
  );
}
