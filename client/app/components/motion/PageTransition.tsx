import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LUXURY_EASE } from "./MotionConfig";

export interface PageTransitionProps {
  routeKey: string;
  children: ReactNode;
}

export function PageTransition({ routeKey, children }: PageTransitionProps) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={routeKey}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.32, ease: LUXURY_EASE }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
