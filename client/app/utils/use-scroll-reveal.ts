import { useEffect, type RefObject } from "react";

/**
 * Progressively activates scroll-reveal transitions on `[data-reveal]` descendants
 * inside `containerRef`. Elements stay visible during SSR and when
 * `prefers-reduced-motion: reduce` is enabled.
 */
export function useScrollReveal(containerRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    const targets = Array.from(
      container.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    if (targets.length === 0) return;

    if (reducedMotion.matches || !("IntersectionObserver" in window)) {
      for (const el of targets) {
        el.dataset.revealState = "visible";
      }
      return;
    }

    // Mark elements as armed only after hydration so SSR remains visible.
    for (const el of targets) {
      if (el.dataset.revealState !== "visible") {
        el.dataset.revealState = "hidden";
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const target = entry.target as HTMLElement;
            target.dataset.revealState = "visible";
            observer.unobserve(target);
          }
        }
      },
      {
        threshold: 0.12,
        rootMargin: "0px 0px -36px 0px",
      },
    );

    for (const el of targets) {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) {
        el.dataset.revealState = "visible";
      } else {
        observer.observe(el);
      }
    }

    function handleMotionChange(event: MediaQueryListEvent) {
      if (event.matches) {
        observer.disconnect();
        for (const el of targets) {
          el.dataset.revealState = "visible";
        }
      }
    }

    reducedMotion.addEventListener("change", handleMotionChange);

    return () => {
      observer.disconnect();
      reducedMotion.removeEventListener("change", handleMotionChange);
    };
  }, [containerRef]);
}
