import {
  Canvas,
  extend,
  useFrame,
  type ThreeElement,
  type ThreeElements,
} from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  CatmullRomCurve3,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RGBAFormat,
  RepeatWrapping,
  TubeGeometry,
  Vector3,
  type Mesh,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

interface PillowCanvasProps {
  isVisible: boolean;
  onReady: () => void;
}

const SETTLE_DURATION = 0.85;
const START_ROTATION = [0.2, -0.48, 0.02] as const;
const REST_ROTATION = [0.16, -0.4, 0] as const;
const START_HEIGHT = 0.055;
const FLOAT_AMPLITUDE = 0.085;
const ROTATION_AMPLITUDE = 0.07;

class PillowGeometry extends RoundedBoxGeometry {
  constructor() {
    super(3.05, 2.1, 0.52, 12, 0.25);
    const positions = this.getAttribute("position");
    const normals = this.getAttribute("normal");
    const halfWidth = 1.525;
    const halfHeight = 1.05;
    const bulgeDepth = 0.35;
    const profileExponent = 1.45;

    for (let index = 0; index < positions.count; index += 1) {
      const normalZ = normals.getZ(index);
      if (Math.abs(normalZ) < 0.5) continue;

      const x = positions.getX(index);
      const y = positions.getY(index);
      const xProfile = Math.max(0, 1 - (x / halfWidth) ** 2);
      const yProfile = Math.max(0, 1 - (y / halfHeight) ** 2);
      const faceFactor = Math.abs(normalZ) ** 6;
      const displacement =
        bulgeDepth *
        xProfile ** profileExponent *
        yProfile ** profileExponent *
        faceFactor;

      positions.setZ(
        index,
        positions.getZ(index) + Math.sign(normalZ) * displacement,
      );

      if (Math.abs(normalZ) > 0.999) {
        const slopeX =
          (-2 *
            profileExponent *
            bulgeDepth *
            x *
            xProfile ** (profileExponent - 1) *
            yProfile ** profileExponent) /
          halfWidth ** 2;
        const slopeY =
          (-2 *
            profileExponent *
            bulgeDepth *
            y *
            yProfile ** (profileExponent - 1) *
            xProfile ** profileExponent) /
          halfHeight ** 2;
        const orientation = Math.sign(normalZ);
        const normalX = -orientation * slopeX;
        const normalY = -orientation * slopeY;
        const normalLength = Math.sqrt(normalX ** 2 + normalY ** 2 + 1);
        normals.setXYZ(
          index,
          normalX / normalLength,
          normalY / normalLength,
          orientation / normalLength,
        );
      }
    }

    positions.needsUpdate = true;
    normals.needsUpdate = true;
  }
}

class PillowBumpTexture extends DataTexture {
  constructor() {
    const size = 64;
    const data = new Uint8Array(size * size * 4);

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const warp = Math.cos((x * Math.PI) / 4);
        const weft = Math.cos((y * Math.PI) / 4);
        const shade = Math.round(128 + warp * 9 + weft * 9);
        const offset = (y * size + x) * 4;

        data[offset] = shade;
        data[offset + 1] = shade;
        data[offset + 2] = shade;
        data[offset + 3] = 255;
      }
    }

    super(data, size, size, RGBAFormat);
    this.colorSpace = NoColorSpace;
    this.wrapS = RepeatWrapping;
    this.wrapT = RepeatWrapping;
    this.repeat.set(3, 3);
    this.generateMipmaps = true;
    this.minFilter = LinearMipmapLinearFilter;
    this.magFilter = LinearFilter;
    this.needsUpdate = true;
  }
}

extend({ PillowGeometry, PillowBumpTexture });

declare module "@react-three/fiber" {
  interface ThreeElements {
    pillowGeometry: ThreeElement<typeof PillowGeometry>;
    pillowBumpTexture: ThreeElement<typeof PillowBumpTexture>;
  }
}

function Pillow({ onReady }: Pick<PillowCanvasProps, "onReady">) {
  const meshRef = useRef<Mesh>(null);
  const animationStarted = useRef(false);
  const elapsed = useRef(0);
  const animationTime = useRef(0);

  useFrame((state, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    if (!animationStarted.current) {
      animationStarted.current = true;
      onReady();
    }

    const frameDelta = Math.min(delta, 0.05);
    elapsed.current = Math.min(elapsed.current + frameDelta, SETTLE_DURATION);
    animationTime.current += frameDelta;
    const progress = elapsed.current / SETTLE_DURATION;
    const eased = 1 - (1 - progress) ** 3;
    const time = animationTime.current;
    const scrollProgress =
      typeof window === "undefined"
        ? 0
        : Math.min(window.scrollY / Math.max(window.innerHeight, 1), 1);
    const pointer = state.pointer;

    mesh.rotation.set(
      START_ROTATION[0] +
        (REST_ROTATION[0] - START_ROTATION[0]) * eased +
        Math.sin(time * 0.36) * ROTATION_AMPLITUDE +
        pointer.y * 0.055 +
        scrollProgress * 0.035,
      START_ROTATION[1] +
        (REST_ROTATION[1] - START_ROTATION[1]) * eased +
        Math.sin(time * 0.29) * ROTATION_AMPLITUDE +
        pointer.x * 0.1 -
        scrollProgress * 0.045,
      Math.sin(time * 0.24) * 0.018 + pointer.x * 0.018,
    );
    mesh.position.y =
      START_HEIGHT * (1 - eased) +
      Math.sin(time * 0.72) * FLOAT_AMPLITUDE +
      scrollProgress * 0.065;
  });

  return (
    <mesh
      ref={meshRef}
      position={[0, START_HEIGHT, 0]}
      rotation={START_ROTATION}
      scale={0.9}
    >
      {/* Attached R3F resources dispose on actual scene unmount, not effect replay. */}
      <pillowGeometry attach="geometry" />
      <meshStandardMaterial
        color="#D8C5AB"
        roughness={0.9}
        bumpScale={0.16}
      >
        <pillowBumpTexture attach="bumpMap" />
      </meshStandardMaterial>
      <PillowSeam />
    </mesh>
  );
}

function PillowSeam() {
  const geometry = useMemo(() => {
    const outline = [
      [-1.28, -0.85],
      [-1.02, -0.91],
      [1.02, -0.91],
      [1.28, -0.85],
      [1.36, -0.72],
      [1.36, 0.72],
      [1.28, 0.85],
      [1.02, 0.91],
      [-1.02, 0.91],
      [-1.28, 0.85],
      [-1.36, 0.72],
      [-1.36, -0.72],
    ] as const;
    const halfWidth = 1.525;
    const halfHeight = 1.05;
    const surface = new CatmullRomCurve3(
      outline.map(([x, y]) => new Vector3(x, y, 0)),
      true,
      "centripetal",
    );
    const points = surface.getPoints(128).map(({ x, y }) => {
      const xProfile = Math.max(0, 1 - (x / halfWidth) ** 2);
      const yProfile = Math.max(0, 1 - (y / halfHeight) ** 2);
      const z =
        0.26 +
        0.35 * xProfile ** 1.45 * yProfile ** 1.45 +
        0.012;

      return new Vector3(x, y, z);
    });

    return new TubeGeometry(
      new CatmullRomCurve3(points, true, "centripetal"),
      128,
      0.009,
      4,
      true,
    );
  }, []);

  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial color="#B5A189" toneMapped={false} />
    </mesh>
  );
}

export default function PillowCanvas({
  isVisible,
  onReady,
}: PillowCanvasProps) {
  return (
    <Canvas
      camera={{ position: [0, 0, 5], fov: 40 }}
      dpr={[1, 1.25]}
      frameloop={isVisible ? "always" : "demand"}
      gl={{ alpha: true, antialias: false, powerPreference: "low-power" }}
      fallback={null}
    >
      <ambientLight intensity={0.38} />
      <hemisphereLight args={["#fffaf2", "#9d866b", 0.55]} />
      <directionalLight position={[3, 4, 5]} intensity={1.8} />
      <Pillow onReady={onReady} />
    </Canvas>
  );
}
