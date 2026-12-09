import {
  Canvas,
  extend,
  useFrame,
  useThree,
  type ThreeElement,
  type ThreeElements,
} from "@react-three/fiber";
import { useEffect, useRef } from "react";
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RGBAFormat,
  RepeatWrapping,
  type Mesh,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

interface PillowCanvasProps {
  onReady: () => void;
}

const SETTLE_DURATION = 0.85;
const START_ROTATION = [0.16, -0.2, 0.015] as const;
const REST_ROTATION = [0.12, -0.25, 0] as const;
const START_HEIGHT = 0.055;

class PillowGeometry extends RoundedBoxGeometry {
  constructor() {
    super(3.2, 2.2, 0.78, 4, 0.42);
    const positions = this.getAttribute("position");
    const normals = this.getAttribute("normal");
    const halfWidth = 1.6;
    const halfHeight = 1.1;
    const bulgeDepth = 0.22;

    for (let index = 0; index < positions.count; index += 1) {
      const normalZ = normals.getZ(index);
      if (Math.abs(normalZ) < 0.5) continue;

      const x = positions.getX(index);
      const y = positions.getY(index);
      const xProfile = Math.max(0, 1 - (x / halfWidth) ** 2);
      const yProfile = Math.max(0, 1 - (y / halfHeight) ** 2);
      const faceFactor = Math.abs(normalZ) ** 6;
      const displacement =
        bulgeDepth * xProfile ** 2 * yProfile ** 2 * faceFactor;

      positions.setZ(
        index,
        positions.getZ(index) + Math.sign(normalZ) * displacement,
      );

      if (Math.abs(normalZ) > 0.999) {
        const slopeX =
          (-4 * bulgeDepth * x * xProfile * yProfile ** 2) / halfWidth ** 2;
        const slopeY =
          (-4 * bulgeDepth * y * yProfile * xProfile ** 2) / halfHeight ** 2;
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
        const shade = Math.round(128 + warp * 7 + weft * 7);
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

function Pillow({ onReady }: PillowCanvasProps) {
  const meshRef = useRef<Mesh>(null);
  const animationStarted = useRef(false);
  const animationFinished = useRef(false);
  const elapsed = useRef(0);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    if (animationStarted.current) return;
    animationStarted.current = true;
    onReady();
    invalidate();
  }, [invalidate, onReady]);

  useFrame((state, delta) => {
    const mesh = meshRef.current;
    if (!animationStarted.current || animationFinished.current || !mesh) return;

    elapsed.current = Math.min(elapsed.current + delta, SETTLE_DURATION);
    const progress = elapsed.current / SETTLE_DURATION;
    const eased = 1 - (1 - progress) ** 3;

    mesh.rotation.set(
      START_ROTATION[0] +
        (REST_ROTATION[0] - START_ROTATION[0]) * eased,
      START_ROTATION[1] +
        (REST_ROTATION[1] - START_ROTATION[1]) * eased,
      START_ROTATION[2] +
        (REST_ROTATION[2] - START_ROTATION[2]) * eased,
    );
    mesh.position.y = START_HEIGHT * (1 - eased);

    if (progress >= 1) {
      animationFinished.current = true;
      return;
    }

    state.invalidate();
  });

  return (
    <mesh
      ref={meshRef}
      position={[0, START_HEIGHT, 0]}
      rotation={START_ROTATION}
    >
      {/* Attached R3F resources dispose on actual scene unmount, not effect replay. */}
      <pillowGeometry attach="geometry" />
      <meshStandardMaterial
        color="#EAE0D5"
        roughness={0.97}
        bumpScale={0.045}
      >
        <pillowBumpTexture attach="bumpMap" />
      </meshStandardMaterial>
    </mesh>
  );
}

export default function PillowCanvas({ onReady }: PillowCanvasProps) {
  return (
    <Canvas
      camera={{ position: [0, 0, 5], fov: 40 }}
      dpr={[1, 1.25]}
      frameloop="demand"
      gl={{ alpha: true, antialias: false, powerPreference: "low-power" }}
      fallback={null}
    >
      <ambientLight intensity={1} />
      <directionalLight position={[3, 4, 5]} intensity={1.2} />
      <Pillow onReady={onReady} />
    </Canvas>
  );
}
