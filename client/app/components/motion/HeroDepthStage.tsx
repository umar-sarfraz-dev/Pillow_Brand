import { useRef, type PointerEvent, type ReactNode } from "react";
import { motion, useMotionValue, useScroll, useSpring, useTransform } from "framer-motion";

export interface HeroDepthStageProps {
  children: ReactNode;
  className?: string;
}

export function HeroDepthStage({ children, className }: HeroDepthStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const px = useMotionValue(0);
  const py = useMotionValue(0);

  const spring = { stiffness: 120, damping: 22, mass: 0.7 };
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-7, 7]), spring);
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [6, -6]), spring);

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start start", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [0, 32]);

  function handleEnter() {
    if (!stageRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    rectRef.current = stageRef.current.getBoundingClientRect();
  }

  function handleMove(event: PointerEvent<HTMLDivElement>) {
    if (!rectRef.current) return;
    const rect = rectRef.current;
    px.set((event.clientX - rect.left) / rect.width - 0.5);
    py.set((event.clientY - rect.top) / rect.height - 0.5);
  }

  function handleLeave() {
    rectRef.current = null;
    px.set(0);
    py.set(0);
  }

  return (
    <motion.div
      ref={stageRef}
      className={className}
      onPointerEnter={handleEnter}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{
        y,
        rotateX,
        rotateY,
        transformPerspective: 1100,
      }}
    >
      {children}
    </motion.div>
  );
}
