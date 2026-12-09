import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from "react";

const PillowCanvas = lazy(() => import("./PillowCanvas"));

interface HeroCanvasBoundaryProps {
  children: ReactNode;
  onError: () => void;
}

interface HeroCanvasBoundaryState {
  hasError: boolean;
}

class HeroCanvasBoundary extends Component<
  HeroCanvasBoundaryProps,
  HeroCanvasBoundaryState
> {
  state: HeroCanvasBoundaryState = { hasError: false };

  static getDerivedStateFromError(): HeroCanvasBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, _errorInfo: ErrorInfo) {
    console.error("Pillow hero scene failed; keeping the static image.", error);
    this.props.onError();
  }

  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

export function HeroScene() {
  const visualRef = useRef<HTMLDivElement>(null);
  const [sceneEnabled, setSceneEnabled] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);

  useEffect(() => {
    const visual = visualRef.current;
    if (!visual) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const smallViewport = window.matchMedia("(max-width: 40rem)");
    let observer: IntersectionObserver | undefined;

    function syncEligibility() {
      observer?.disconnect();
      observer = undefined;
      setSceneReady(false);

      if (reducedMotion.matches || smallViewport.matches || sceneFailed) {
        setSceneEnabled(false);
        return;
      }

      if (!("IntersectionObserver" in window)) {
        setSceneEnabled(true);
        return;
      }

      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer?.disconnect();
            setSceneEnabled(true);
          }
        },
        { rootMargin: "80px" },
      );
      const target = visualRef.current;
      if (target) observer.observe(target);
    }

    reducedMotion.addEventListener("change", syncEligibility);
    smallViewport.addEventListener("change", syncEligibility);
    syncEligibility();

    return () => {
      observer?.disconnect();
      reducedMotion.removeEventListener("change", syncEligibility);
      smallViewport.removeEventListener("change", syncEligibility);
    };
  }, [sceneFailed]);

  function handleSceneError() {
    setSceneReady(false);
    setSceneFailed(true);
  }

  return (
    <div className="home-hero__visual" ref={visualRef}>
      <img
        className="home-hero__image"
        src="/images/optimized/main-bedroom-hero.webp"
        alt="A softly lit bedroom with neutral bedding and pillows."
        width={1344}
        height={756}
        loading="eager"
        fetchPriority="high"
        decoding="async"
        data-scene-ready={sceneReady}
      />
      {sceneEnabled && !sceneFailed && (
        <div className="home-hero__canvas" aria-hidden="true">
          <HeroCanvasBoundary onError={handleSceneError}>
            <Suspense fallback={null}>
              <PillowCanvas onReady={() => setSceneReady(true)} />
            </Suspense>
          </HeroCanvasBoundary>
        </div>
      )}
    </div>
  );
}
