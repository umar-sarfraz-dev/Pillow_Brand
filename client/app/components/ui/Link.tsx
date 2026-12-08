import { Link as RouterLink } from "react-router";
import type { ComponentProps } from "react";

export type LinkProps = ComponentProps<typeof RouterLink>;

export function Link({ className, ...props }: LinkProps) {
  const classes = ["pillow-link", className].filter(Boolean).join(" ");

  return <RouterLink {...props} className={classes} />;
}
