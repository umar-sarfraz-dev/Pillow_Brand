import {
  Canvas,
  extend,
  useFrame,
  type ThreeElement,
} from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import {
  CanvasTexture,
  CatmullRomCurve3,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RGBAFormat,
  RepeatWrapping,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

interface PillowCanvasProps {
  isVisible: boolean;
  onReady: () => void;
}

const SETTLE_DURATION = 0.9;
const START_ROTATION = [0.2, -0.44, 0.04] as const;
const REST_ROTATION = [0.1, -0.22, -0.02] as const;
const START_HEIGHT = 0.14;
const FLOAT_AMPLITUDE = 0.13;

class PillowGeometry extends RoundedBoxGeometry {
  constructor() {
    super(2.85, 1.95, 0.52, 16, 0.25);
    const positions = this.getAttribute("position");
    const normals = this.getAttribute("normal");
    const halfWidth = 1.425;
    const halfHeight = 0.975;
    const bulgeDepth = 0.36;
    const profileExponent = 1.42;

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
        const grain = Math.sin((x + y) * 0.7) * 3;
        const shade = Math.round(128 + warp * 8 + weft * 8 + grain);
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
    this.repeat.set(4, 4);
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

function createSoftShadowTexture(): CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const gradient = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  gradient.addColorStop(0, "rgba(43, 35, 29, 0.2)");
  gradient.addColorStop(0.55, "rgba(43, 35, 29, 0.08)");
  gradient.addColorStop(1, "rgba(43, 35, 29, 0)");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function createNaturalTagTexture(): CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 144;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#FAF7F2";
  ctx.fillRect(0, 0, 256, 144);
  ctx.strokeStyle = "#C6B49E";
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 244, 132);

  ctx.fillStyle = "#2B231D";
  ctx.font = "600 40px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("100%", 128, 66);
  ctx.font = "500 32px sans-serif";
  ctx.fillText("Natural", 128, 108);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function PillowSeam({ color = "#B5A189" }: { color?: string }) {
  const geometry = useMemo(() => {
    const outline = [
      [-1.19, -0.78],
      [-0.95, -0.84],
      [0.95, -0.84],
      [1.19, -0.78],
      [1.26, -0.66],
      [1.26, 0.66],
      [1.19, 0.78],
      [0.95, 0.84],
      [-0.95, 0.84],
      [-1.19, 0.78],
      [-1.26, 0.66],
      [-1.26, -0.66],
    ] as const;
    const halfWidth = 1.425;
    const halfHeight = 0.975;
    const surface = new CatmullRomCurve3(
      outline.map(([x, y]) => new Vector3(x, y, 0)),
      true,
      "centripetal",
    );
    const points = surface.getPoints(96).map(({ x, y }) => {
      const xProfile = Math.max(0, 1 - (x / halfWidth) ** 2);
      const yProfile = Math.max(0, 1 - (y / halfHeight) ** 2);
      const z = 0.26 + 0.36 * xProfile ** 1.42 * yProfile ** 1.42 + 0.01;
      return new Vector3(x, y, z);
    });

    return new TubeGeometry(
      new CatmullRomCurve3(points, true, "centripetal"),
      96,
      0.0085,
      6,
      true,
    );
  }, []);

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color={color} roughness={0.92} />
    </mesh>
  );
}

function FloatingCottonBoll({
  position,
  scale = 1,
  phase = 0,
}: {
  position: [number, number, number];
  scale?: number;
  phase?: number;
}) {
  const groupRef = useRef<Group>(null);

  useFrame(({ clock }) => {
    const g = groupRef.current;
    if (!g) return;
    const t = clock.getElapsedTime() + phase;
    g.position.y = position[1] + Math.sin(t * 1.1) * 0.14;
    g.position.x = position[0] + Math.cos(t * 0.7) * 0.08;
    g.rotation.z = Math.sin(t * 0.6) * 0.2;
    g.rotation.y = t * 0.25;
  });

  return (
    <group ref={groupRef} position={position} scale={scale}>
      <mesh position={[0, 0.05, 0]}>
        <sphereGeometry args={[0.095, 12, 12]} />
        <meshStandardMaterial color="#FAF7F2" roughness={0.95} />
      </mesh>
      <mesh position={[-0.07, -0.02, 0.02]}>
        <sphereGeometry args={[0.075, 12, 12]} />
        <meshStandardMaterial color="#F3EDE4" roughness={0.95} />
      </mesh>
      <mesh position={[0.07, -0.02, -0.02]}>
        <sphereGeometry args={[0.075, 12, 12]} />
        <meshStandardMaterial color="#FAF7F2" roughness={0.95} />
      </mesh>
      <mesh position={[0, -0.08, 0]} rotation={[0.4, 0, 0]}>
        <coneGeometry args={[0.06, 0.1, 5]} />
        <meshStandardMaterial color="#8A7662" roughness={0.9} />
      </mesh>
    </group>
  );
}

function FloatingCloud({
  position,
  scale = 1,
  phase = 0,
}: {
  position: [number, number, number];
  scale?: number;
  phase?: number;
}) {
  const groupRef = useRef<Group>(null);

  useFrame(({ clock }) => {
    const g = groupRef.current;
    if (!g) return;
    const t = clock.getElapsedTime() + phase;
    g.position.y = position[1] + Math.sin(t * 0.85) * 0.1;
    g.position.x = position[0] + Math.cos(t * 0.5) * 0.06;
  });

  return (
    <group ref={groupRef} position={position} scale={scale}>
      <mesh position={[0, 0.04, 0]}>
        <sphereGeometry args={[0.16, 14, 14]} />
        <meshStandardMaterial color="#FAF7F2" roughness={0.98} />
      </mesh>
      <mesh position={[-0.14, -0.03, 0]}>
        <sphereGeometry args={[0.12, 14, 14]} />
        <meshStandardMaterial color="#F5EFE7" roughness={0.98} />
      </mesh>
      <mesh position={[0.14, -0.03, 0]}>
        <sphereGeometry args={[0.125, 14, 14]} />
        <meshStandardMaterial color="#FAF7F2" roughness={0.98} />
      </mesh>
    </group>
  );
}

function FloatingFeather({
  position,
  rotation = [0, 0, 0],
  phase = 0,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  phase?: number;
}) {
  const meshRef = useRef<Mesh>(null);

  useFrame(({ clock }) => {
    const m = meshRef.current;
    if (!m) return;
    const t = clock.getElapsedTime() + phase;
    m.position.y = position[1] + Math.sin(t * 1.2) * 0.12;
    m.rotation.z = rotation[2] + Math.sin(t * 0.8) * 0.16;
  });

  return (
    <mesh
      ref={meshRef}
      position={position}
      rotation={rotation}
      scale={[0.38, 1.1, 0.08]}
    >
      <sphereGeometry args={[0.14, 10, 10]} />
      <meshStandardMaterial
        color="#FAF7F2"
        roughness={0.95}
        transparent
        opacity={0.9}
      />
    </mesh>
  );
}

function PillowComposition({ onReady }: Pick<PillowCanvasProps, "onReady">) {
  const heroGroupRef = useRef<Group>(null);
  const backPillowRef = useRef<Mesh>(null);
  const foldedCoverRef = useRef<Group>(null);
  const shadowRef = useRef<Mesh>(null);
  const shadowMatRef = useRef<MeshBasicMaterial>(null);

  const [hovered, setHovered] = useState(false);
  const hoverCompression = useRef(0);
  const animationStarted = useRef(false);
  const elapsed = useRef(0);
  const animationTime = useRef(0);

  const shadowTexture = useMemo(() => createSoftShadowTexture(), []);
  const tagTexture = useMemo(() => createNaturalTagTexture(), []);

  useFrame((state, delta) => {
    const heroGroup = heroGroupRef.current;
    if (!heroGroup) return;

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

    const targetHover = hovered ? 1 : 0;
    hoverCompression.current += (targetHover - hoverCompression.current) * 0.08;
    const press = hoverCompression.current;

    const scrollProgress =
      typeof window === "undefined"
        ? 0
        : Math.min(window.scrollY / Math.max(window.innerHeight, 1), 1);
    const pointer = state.pointer;

    const floatOffset = Math.sin(time * 1.1) * FLOAT_AMPLITUDE;

    heroGroup.rotation.set(
      START_ROTATION[0] +
        (REST_ROTATION[0] - START_ROTATION[0]) * eased +
        Math.sin(time * 0.48) * 0.07 +
        pointer.y * 0.09 -
        press * 0.05 +
        scrollProgress * 0.04,
      START_ROTATION[1] +
        (REST_ROTATION[1] - START_ROTATION[1]) * eased +
        Math.sin(time * 0.56) * 0.18 +
        pointer.x * 0.15 -
        scrollProgress * 0.07,
      START_ROTATION[2] +
        (REST_ROTATION[2] - START_ROTATION[2]) * eased +
        Math.cos(time * 0.4) * 0.025 +
        pointer.x * 0.02,
    );

    heroGroup.position.y =
      START_HEIGHT * (1 - eased) +
      floatOffset -
      press * 0.045 +
      scrollProgress * 0.05;

    const scalePress = 1 - press * 0.035;
    heroGroup.scale.set(scalePress, scalePress, 1 - press * 0.08);

    if (backPillowRef.current) {
      backPillowRef.current.position.y =
        0.24 + Math.sin(time * 0.95 + 1.1) * 0.05;
    }

    if (foldedCoverRef.current) {
      foldedCoverRef.current.position.y =
        -0.78 + Math.sin(time * 1.05 + 2.2) * 0.035;
    }

    if (shadowRef.current && shadowMatRef.current) {
      const normalizedHeight =
        (floatOffset + FLOAT_AMPLITUDE) / (2 * FLOAT_AMPLITUDE);
      const scale = 1.08 - normalizedHeight * 0.12;
      shadowRef.current.scale.set(scale, scale * 0.64, 1);
      shadowMatRef.current.opacity = 0.85 - normalizedHeight * 0.22;
    }
  });

  return (
    <group
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      <group ref={heroGroupRef} position={[0, START_HEIGHT, 0]}>
        {/* Foreground ultra-plush ivory/cashmere sleeping pillow */}
        <mesh position={[-0.18, 0.04, 0.28]} scale={1.02}>
          <pillowGeometry attach="geometry" />
          <meshPhysicalMaterial
            color="#EDE3D5"
            roughness={0.86}
            metalness={0}
            sheen={0.75}
            sheenRoughness={0.65}
            sheenColor="#FAF7F2"
            bumpScale={0.12}
          >
            <pillowBumpTexture attach="bumpMap" />
          </meshPhysicalMaterial>
          <PillowSeam color="#C4A47C" />
        </mesh>

        {/* Stacked almond/champagne pillow behind/beside */}
        <mesh
          ref={backPillowRef}
          position={[0.48, 0.24, -0.45]}
          rotation={[-0.12, 0.3, 0.06]}
          scale={0.9}
        >
          <pillowGeometry attach="geometry" />
          <meshPhysicalMaterial
            color="#C9B7A1"
            roughness={0.88}
            metalness={0}
            sheen={0.55}
            sheenRoughness={0.72}
            sheenColor="#EAE0D5"
            bumpScale={0.14}
          >
            <pillowBumpTexture attach="bumpMap" />
          </meshPhysicalMaterial>
          <PillowSeam color="#A8937A" />
        </mesh>

        {/* Folded natural pillow cover + 100% Natural hang tag */}
        <group
          ref={foldedCoverRef}
          position={[0.92, -0.78, 0.42]}
          rotation={[0.28, -0.32, -0.06]}
        >
          <mesh>
            <boxGeometry args={[1.05, 0.16, 0.72]} />
            <meshPhysicalMaterial
              color="#FAF7F2"
              roughness={0.9}
              sheen={0.6}
              sheenColor="#FFFFFF"
              bumpScale={0.08}
            >
              <pillowBumpTexture attach="bumpMap" />
            </meshPhysicalMaterial>
          </mesh>
          <mesh position={[0, 0.085, 0.04]}>
            <boxGeometry args={[1.02, 0.03, 0.62]} />
            <meshPhysicalMaterial color="#EAE0D5" roughness={0.88} />
          </mesh>
          {tagTexture && (
            <mesh position={[0.64, 0.18, 0.05]} rotation={[0, 0, -0.18]}>
              <planeGeometry args={[0.48, 0.28]} />
              <meshBasicMaterial map={tagTexture} side={DoubleSide} />
            </mesh>
          )}
        </group>
      </group>

      {/* Floating cotton bolls, clouds, and feathers */}
      <FloatingCottonBoll position={[-0.65, 1.15, 0.2]} scale={1.05} phase={0} />
      <FloatingCottonBoll position={[1.65, 1.05, -0.25]} scale={0.9} phase={2.1} />
      <FloatingCottonBoll position={[0.15, -1.08, 0.45]} scale={0.95} phase={4.2} />

      <FloatingCloud position={[-1.45, -0.72, 0.35]} scale={1.15} phase={0.5} />
      <FloatingCloud position={[1.05, 1.32, -0.3]} scale={0.9} phase={2.8} />

      <FloatingFeather position={[-1.78, 0.15, 0.25]} rotation={[0.1, 0.2, 0.55]} phase={0.2} />
      <FloatingFeather position={[1.88, 0.35, 0.15]} rotation={[0.1, -0.2, -0.45]} phase={1.9} />
      <FloatingFeather position={[1.38, -0.98, 0.4]} rotation={[0.2, 0.1, 0.7]} phase={3.4} />

      {/* Soft ambient floor drop shadow */}
      {shadowTexture && (
        <mesh
          ref={shadowRef}
          position={[0.05, -1.48, -0.1]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[1.08, 0.64, 1]}
        >
          <planeGeometry args={[4.1, 2.5]} />
          <meshBasicMaterial
            ref={shadowMatRef}
            map={shadowTexture}
            transparent
            depthWrite={false}
            opacity={0.75}
          />
        </mesh>
      )}
    </group>
  );
}

export default function PillowCanvas({
  isVisible,
  onReady,
}: PillowCanvasProps) {
  return (
    <Canvas
      camera={{ position: [0, 0.04, 4.75], fov: 38 }}
      dpr={[1, 1.5]}
      frameloop={isVisible ? "always" : "demand"}
      gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
      fallback={null}
    >
      <ambientLight intensity={0.52} color="#FFFDF9" />
      <hemisphereLight args={["#FFFAF2", "#9D866B", 0.7]} />
      <directionalLight position={[3.2, 4.4, 4.8]} intensity={1.75} color="#FFF8EE" />
      <directionalLight position={[-3.5, 2.2, -3.0]} intensity={0.8} color="#E6CEAE" />
      <PillowComposition onReady={onReady} />
    </Canvas>
  );
}
