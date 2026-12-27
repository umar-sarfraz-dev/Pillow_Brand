import type { ReactNode } from "react";
import { MotionConfig as FramerMotionConfig } from "framer-motion";

export interface PillowMotionConfigProps {
  children: ReactNode;
}

export const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;

export function PillowMotionConfig({ children }: PillowMotionConfigProps) {
  return (
    <FramerMotionConfig
      reducedMotion="user"
      transition={{ duration: 0.65, ease: LUXURY_EASE }}
    >
      {children}
    </FramerMotionConfig>
  );
}
