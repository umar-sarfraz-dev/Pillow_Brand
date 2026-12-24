import { useEffect, useRef, useState, type PointerEvent } from "react";

function CottonBollProp({ className }: { className: string }) {
  return (
    <svg
      className={className}
      width="44"
      height="44"
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="24" cy="17" r="9.5" fill="#FFFDF9" stroke="#E5D9CC" strokeWidth="1" />
      <circle cx="16.5" cy="23.5" r="8" fill="#FAF7F2" stroke="#E5D9CC" strokeWidth="1" />
      <circle cx="31.5" cy="23.5" r="8" fill="#F5EFE6" stroke="#E5D9CC" strokeWidth="1" />
      <path
        d="M17 31C20.5 33.5 27.5 33.5 31 31L27 38.5C25.2 39.5 22.8 39.5 21 38.5L17 31Z"
        fill="#9B856E"
      />
    </svg>
  );
}

function FeatherProp({ className }: { className: string }) {
  return (
    <svg
      className={className}
      width="42"
      height="42"
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M37 8C26 9.5 16.5 18 12 31L9.5 40M12 31C19.5 30 28 24.5 34 16.5M18 23.5L16.5 17.5M25.5 18.5L24 12.5"
        stroke="#C4A47C"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SoftCloudProp({ className }: { className: string }) {
  return (
    <svg
      className={className}
      width="68"
      height="40"
      viewBox="0 0 72 42"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M18 34H54C60.6 34 66 28.6 66 22C66 15.9 61.4 10.9 55.5 10.1C52.9 4.7 47.4 1 41 1C33.1 1 26.5 6.8 25.3 14.4C24.2 14.1 23.1 14 22 14C14.8 14 9 19.8 9 27C9 30.9 13.1 34 18 34Z"
        fill="#FAF7F2"
        stroke="#EAE0D5"
        strokeWidth="1.2"
      />
    </svg>
  );
}

export function HeroPillowStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [scrollShift, setScrollShift] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(query.matches);

    function handleChange(event: MediaQueryListEvent) {
      setReducedMotion(event.matches);
      if (event.matches) {
        setPointer({ x: 0, y: 0 });
        setScrollShift(0);
      }
    }

    query.addEventListener("change", handleChange);
    return () => query.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;

    function handleScroll() {
      const progress = Math.min(window.scrollY / Math.max(window.innerHeight, 1), 1);
      setScrollShift(progress * 20);
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, [reducedMotion]);

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (reducedMotion || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const normX = (event.clientX - rect.left) / rect.width - 0.5;
    const normY = (event.clientY - rect.top) / rect.height - 0.5;

    setPointer({ x: normX, y: normY });
  }

  function handlePointerLeave() {
    setHovered(false);
    setPointer({ x: 0, y: 0 });
  }

  const rotateX = -pointer.y * 12;
  const rotateY = pointer.x * 14;

  return (
    <div
      ref={stageRef}
      className="hero-pillow-stage"
      onPointerEnter={() => setHovered(true)}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      data-hovered={hovered}
    >
      {/* Secondary linen pillow layered behind & upper-right */}
      <div
        className="hero-pillow-stage__secondary-wrap"
        style={
          reducedMotion
            ? undefined
            : {
                transform: `perspective(1000px) translate3d(${pointer.x * -14}px, ${-scrollShift * 0.55 + pointer.y * -10}px, 0) rotateX(${rotateX * 0.5}deg) rotateY(${rotateY * 0.5}deg) rotate(7deg)`,
              }
        }
      >
        <img
          src="/images/optimized/pillow-cover-product-shot.webp"
          alt="Tailored organic linen pillow cover layered behind the main pillow."
          width={1024}
          height={1024}
          loading="eager"
          decoding="async"
          className="hero-pillow-stage__secondary"
        />
      </div>

      {/* Main foreground transparent pillow */}
      <div
        className="hero-pillow-stage__tilt"
        style={
          reducedMotion
            ? undefined
            : {
                transform: `perspective(1000px) translate3d(${pointer.x * 10}px, ${-scrollShift + pointer.y * 8}px, 0) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(${hovered ? 1.025 : 1})`,
              }
        }
      >
        <img
          src="/images/3d-hero-image.png"
          alt="Plush natural cotton-linen sleeping pillow floating in soft light."
          width={576}
          height={576}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="hero-pillow-stage__image"
        />
      </div>

      {/* Folded linen textile / cover resting softly at lower-right base */}
      <div
        className="hero-pillow-stage__folded-wrap"
        style={
          reducedMotion
            ? undefined
            : {
                transform: `perspective(1000px) translate3d(${pointer.x * 18}px, ${-scrollShift * 0.35 + pointer.y * 12}px, 0) rotate(-4deg)`,
              }
        }
      >
        <img
          src="/images/optimized/bedsheet-product-shot.webp"
          alt="Folded natural cotton-linen bedding and pillow cover."
          width={1024}
          height={1024}
          loading="eager"
          decoding="async"
          className="hero-pillow-stage__folded"
        />
      </div>

      {/* Subtle floating soft props with gentle parallax */}
      <div
        className="hero-pillow-stage__props"
        aria-hidden="true"
        style={
          reducedMotion
            ? undefined
            : {
                transform: `translate3d(${pointer.x * 22}px, ${-scrollShift * 0.75 + pointer.y * 16}px, 0)`,
              }
        }
      >
        <CottonBollProp className="hero-prop hero-prop--cotton-1" />
        <CottonBollProp className="hero-prop hero-prop--cotton-2" />
        <FeatherProp className="hero-prop hero-prop--feather-1" />
        <FeatherProp className="hero-prop hero-prop--feather-2" />
        <SoftCloudProp className="hero-prop hero-prop--cloud-1" />
        <SoftCloudProp className="hero-prop hero-prop--cloud-2" />
      </div>

      <div className="hero-pillow-stage__shadow" aria-hidden="true" />
    </div>
  );
}
