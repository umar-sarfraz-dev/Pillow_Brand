import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { LUXURY_EASE } from "./MotionConfig";

export interface RevealMaskProps {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}

export function RevealMask({
  children,
  delay = 0,
  y = 22,
  className,
}: RevealMaskProps) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.65, delay, ease: LUXURY_EASE }}
    >
      {children}
    </motion.div>
  );
}
