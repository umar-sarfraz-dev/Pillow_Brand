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

const heroVisuals = [
  {
    src: "/images/optimized/main-bedroom-hero.webp",
    alt: "A softly lit bedroom with neutral bedding and pillows.",
  },
  {
    src: "/images/optimized/bedsheets-lifestyle.webp",
    alt: "Neutral bedsheets arranged across a bed.",
  },
  {
    src: "/images/optimized/pillows-lifestyle.webp",
    alt: "Neutral pillows arranged on a bed.",
  },
  {
    src: "/images/optimized/pillow-covers-lifestyle.webp",
    alt: "Neutral pillow covers arranged on a bed.",
  },
] as const;

const PILLOW_REFERENCE_IMAGE = "/images/optimized/3d-pillow-reference.webp";
const VISUAL_TRANSITION_INTERVAL = 7200;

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
  const [sceneVisible, setSceneVisible] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  const [animationsDisabled, setAnimationsDisabled] = useState(false);
  const [activeVisual, setActiveVisual] = useState(0);

  useEffect(() => {
    const visual = visualRef.current;
    if (!visual) return;

    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const smallViewport = window.matchMedia("(max-width: 40rem)");
    let observer: IntersectionObserver | undefined;

    function syncEligibility() {
      observer?.disconnect();
      observer = undefined;
      setSceneReady(false);
      setAnimationsDisabled(
        reducedMotionQuery.matches || smallViewport.matches,
      );
      setSceneVisible(false);

      if (
        reducedMotionQuery.matches ||
        smallViewport.matches ||
        sceneFailed
      ) {
        setSceneEnabled(false);
        return;
      }

      if (!("IntersectionObserver" in window)) {
        setSceneEnabled(true);
        setSceneVisible(true);
        return;
      }

      observer = new IntersectionObserver(
        (entries) => {
          const isVisible = entries.some((entry) => entry.isIntersecting);
          setSceneVisible(isVisible);
          if (isVisible) {
            setSceneEnabled(true);
          }
        },
        { rootMargin: "80px" },
      );
      const target = visualRef.current;
      if (target) observer.observe(target);
    }

    reducedMotionQuery.addEventListener("change", syncEligibility);
    smallViewport.addEventListener("change", syncEligibility);
    syncEligibility();

    return () => {
      observer?.disconnect();
      reducedMotionQuery.removeEventListener("change", syncEligibility);
      smallViewport.removeEventListener("change", syncEligibility);
    };
  }, [sceneFailed]);

  useEffect(() => {
    if (animationsDisabled) return;

    const interval = window.setInterval(() => {
      setActiveVisual((current) => (current + 1) % heroVisuals.length);
    }, VISUAL_TRANSITION_INTERVAL);

    return () => window.clearInterval(interval);
  }, [animationsDisabled]);

  function handleSceneError() {
    setSceneReady(false);
    setSceneFailed(true);
  }

  return (
    <div
      className="home-hero__visual"
      ref={visualRef}
      data-scene-ready={sceneReady}
      role="img"
      aria-label={`${heroVisuals[activeVisual].alt} A neutral pillow.`}
    >
      {heroVisuals.map((visual, index) => (
        <img
          key={visual.src}
          className="home-hero__image"
          src={visual.src}
          alt=""
          aria-hidden="true"
          width={index === 0 ? 1344 : 1152}
          height={index === 0 ? 756 : 864}
          loading="eager"
          fetchPriority={index === 0 ? "high" : "auto"}
          decoding="async"
          data-active={index === activeVisual}
        />
      ))}
      <img
        className="home-hero__pillow-fallback"
        src={PILLOW_REFERENCE_IMAGE}
        alt=""
        aria-hidden="true"
        width={1024}
        height={1024}
        loading="eager"
        decoding="async"
      />
      {sceneEnabled && !sceneFailed && (
        <div className="home-hero__canvas" aria-hidden="true">
          <HeroCanvasBoundary onError={handleSceneError}>
            <Suspense fallback={null}>
              <PillowCanvas
                isVisible={sceneVisible}
                onReady={() => setSceneReady(true)}
              />
            </Suspense>
          </HeroCanvasBoundary>
        </div>
      )}
    </div>
  );
}
