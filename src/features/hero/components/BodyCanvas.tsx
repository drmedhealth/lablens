"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { useMemo, useRef } from "react";
import * as THREE from "three";

import type { BodyOrgan, OrganActivity } from "@/lib/domain/organs";

import { ORGAN_SHAPES, FLOW_POINTS, type ShapeSpec } from "../lib/anatomy";
import { organColor, type ScenePalette } from "../lib/palette";
import type { RenderProfile } from "../lib/quality";

/*
 * React Three Fiber 9 creates a THREE.Clock for every canvas, and three r183+
 * logs a deprecation warning for it. The warning comes from the library, not our
 * code, so that one message is dropped; every other three.js message is passed on.
 */
const CLOCK_DEPRECATION = "Clock: This module has been deprecated";
THREE.setConsoleFunction(
  (level: "log" | "warn" | "error", message: string, ...params: unknown[]) => {
    if (level === "warn" && typeof message === "string" && message.includes(CLOCK_DEPRECATION)) {
      return;
    }
    if (level === "error") console.error(message, ...params);
    else console.warn(message, ...params);
  },
);

export interface BodyCanvasProps {
  activity: Record<BodyOrgan, OrganActivity>;
  palette: ScenePalette;
  profile: RenderProfile;
  /** When false the render loop only renders on demand (off-screen or reduced motion). */
  running: boolean;
  selected: BodyOrgan | null;
  onSelect: (organ: BodyOrgan) => void;
  onDowngrade: () => void;
}

/* -------------------------------------------------------------------------- */
/* Translucent body shell: one solid colour whose opacity rises at grazing    */
/* angles (rim light), plus a horizontal scan line sweeping upwards.          */
/* -------------------------------------------------------------------------- */

const SHELL_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vY;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec4 mv = viewMatrix * world;
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    vY = world.y;
    gl_Position = projectionMatrix * mv;
  }
`;

const SHELL_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uRim;
  uniform float uScanY;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vY;
  void main() {
    float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.2);
    float scan = 1.0 - smoothstep(0.0, 0.05, abs(vY - uScanY));
    gl_FragColor = vec4(uColor, clamp(uOpacity + rim * uRim + scan * 0.18, 0.0, 1.0));
  }
`;

const SHELL_PARTS: readonly ShapeSpec[] = [
  { kind: "sphere", args: [0.3], position: [0, 1.45, 0] },
  { kind: "cylinder", args: [0.1, 0.12, 0.26], position: [0, 1.08, 0] },
  { kind: "capsule", args: [0.42, 0.72], position: [0, 0.42, 0], scale: [1.18, 1, 0.62] },
  { kind: "sphere", args: [0.38], position: [0, -0.32, 0], scale: [1.1, 0.55, 0.62] },
  { kind: "capsule", args: [0.1, 1.15], position: [-0.62, 0.3, 0], rotation: [0, 0, -0.14] },
  { kind: "capsule", args: [0.1, 1.15], position: [0.62, 0.3, 0], rotation: [0, 0, 0.14] },
  { kind: "capsule", args: [0.14, 1.3], position: [-0.21, -1.2, 0], rotation: [0, 0, -0.03] },
  { kind: "capsule", args: [0.14, 1.3], position: [0.21, -1.2, 0], rotation: [0, 0, 0.03] },
];

function Geometry({ spec, segments }: { spec: ShapeSpec; segments: number }) {
  const [a = 0.1, b = 0.1, c = 0.1] = spec.args;
  switch (spec.kind) {
    case "sphere":
      return <sphereGeometry args={[a, segments, segments]} />;
    case "cylinder":
      return <cylinderGeometry args={[a, b, c, segments]} />;
    case "cone":
      return <coneGeometry args={[a, b, segments]} />;
    case "capsule":
      return <capsuleGeometry args={[a, b, Math.max(4, segments / 4), segments]} />;
  }
}

function BodyShell({ palette, profile }: { palette: ScenePalette; profile: RenderProfile }) {
  const materials = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(palette.body) },
      uOpacity: { value: palette.bodyOpacity },
      uRim: { value: palette.rimStrength },
      uScanY: { value: 0 },
    }),
    [palette],
  );

  useFrame(({ clock }) => {
    // Scan line sweeps from feet to head.
    const scanY = profile.animate ? -2 + ((clock.elapsedTime * 0.45) % 1) * 4 : 10;
    for (const material of materials.current) {
      const uniform = material?.uniforms.uScanY;
      if (uniform) uniform.value = scanY;
    }
  });

  return (
    <group>
      {SHELL_PARTS.map((spec, i) => (
        <mesh key={i} position={spec.position} rotation={spec.rotation} scale={spec.scale}>
          <Geometry spec={spec} segments={profile.segments} />
          <shaderMaterial
            ref={(m) => {
              materials.current[i] = m;
            }}
            vertexShader={SHELL_VERTEX}
            fragmentShader={SHELL_FRAGMENT}
            uniforms={uniforms}
            transparent
            depthWrite={false}
            blending={palette.additive ? THREE.AdditiveBlending : THREE.NormalBlending}
          />
        </mesh>
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Organs                                                                     */
/* -------------------------------------------------------------------------- */

function Organ({
  organ,
  activity,
  palette,
  profile,
  selected,
  onSelect,
}: {
  organ: Exclude<BodyOrgan, "blood">;
  activity: OrganActivity;
  palette: ScenePalette;
  profile: RenderProfile;
  selected: boolean;
  onSelect: (organ: BodyOrgan) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const materials = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const abnormal = activity.severity !== "none";
  const color = abnormal ? organColor(activity, palette) : palette.organIdle;
  const layout = ORGAN_SHAPES[organ];
  const segments = Math.max(12, profile.segments / 2);

  useFrame(({ clock }) => {
    const speed = 2 + activity.intensity * 2;
    const pulse = profile.animate ? 0.75 + 0.25 * Math.sin(clock.elapsedTime * speed) : 1;
    const emissive = abnormal ? 0.6 + activity.intensity * 2.6 * pulse : 0.12;
    for (const material of materials.current) {
      if (material) material.emissiveIntensity = emissive;
    }
    const g = group.current;
    if (g) g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, selected ? 1.15 : 1, 0.15));
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    onSelect(organ);
  };

  return (
    <group
      ref={group}
      position={layout.position}
      rotation={layout.rotation}
      onClick={handleClick}
      onPointerOver={() => {
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "";
      }}
    >
      {layout.parts.map((spec, i) => (
        <mesh key={i} position={spec.position} rotation={spec.rotation} scale={spec.scale}>
          <Geometry spec={spec} segments={segments} />
          <meshStandardMaterial
            ref={(m) => {
              materials.current[i] = m;
            }}
            color={color}
            emissive={abnormal ? color : palette.normal}
            transparent
            opacity={abnormal ? 0.95 : 0.55}
            roughness={0.35}
            metalness={0.1}
            toneMapped={!abnormal}
          />
        </mesh>
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Blood cells flowing around a circulation loop                              */
/* -------------------------------------------------------------------------- */

const FLOW_PATH = new THREE.CatmullRomCurve3(
  FLOW_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  true,
);

function seeded(i: number): number {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function BloodCells({
  activity,
  palette,
  profile,
}: {
  activity: OrganActivity;
  palette: ScenePalette;
  profile: RenderProfile;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const count = profile.cellCount;
  const helpers = useMemo(() => ({ dummy: new THREE.Object3D(), point: new THREE.Vector3() }), []);
  const cells = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        offset: i / count,
        dx: (seeded(i) - 0.5) * 0.09,
        dy: (seeded(i + 99) - 0.5) * 0.09,
        dz: (seeded(i + 199) - 0.5) * 0.09,
        spin: seeded(i + 299) * Math.PI,
      })),
    [count],
  );

  const abnormal = activity.severity !== "none";
  const color = abnormal ? organColor(activity, palette) : palette.severe;
  const intensity = abnormal ? 0.8 + activity.intensity * 1.6 : 0.35;

  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    const { dummy, point } = helpers;
    const t = profile.animate ? clock.elapsedTime * 0.04 : 0;
    cells.forEach((cell, i) => {
      FLOW_PATH.getPointAt((cell.offset + t) % 1, point);
      dummy.position.set(point.x + cell.dx, point.y + cell.dy, point.z + cell.dz);
      dummy.rotation.set(cell.spin + t * 6, cell.spin, 0);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      key={count}
      ref={mesh}
      args={[undefined, undefined, count]}
      frustumCulled={false}
    >
      <torusGeometry args={[0.024, 0.012, 6, 12]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={intensity}
        toneMapped={!abnormal}
      />
    </instancedMesh>
  );
}

/* -------------------------------------------------------------------------- */
/* Scene                                                                      */
/* -------------------------------------------------------------------------- */

const SOLID_ORGANS = ["heart", "liver", "kidneys", "thyroid", "metabolic"] as const;

function Figure({ activity, palette, profile, selected, onSelect }: BodyCanvasProps) {
  const root = useRef<THREE.Group>(null);

  useFrame(({ clock, pointer }) => {
    const g = root.current;
    if (!g) return;
    const sway = profile.animate ? Math.sin(clock.elapsedTime * 0.3) * 0.35 : 0;
    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, sway + pointer.x * 0.4, 0.05);
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, -pointer.y * 0.08, 0.05);
    g.position.y = profile.animate ? Math.sin(clock.elapsedTime * 0.8) * 0.03 : 0;
  });

  return (
    <group ref={root}>
      <BodyShell palette={palette} profile={profile} />
      {SOLID_ORGANS.map((organ) => (
        <Organ
          key={organ}
          organ={organ}
          activity={activity[organ]}
          palette={palette}
          profile={profile}
          selected={selected === organ}
          onSelect={onSelect}
        />
      ))}
      <BloodCells activity={activity.blood} palette={palette} profile={profile} />
    </group>
  );
}

export default function BodyCanvas(props: BodyCanvasProps) {
  const { palette, profile, running, onDowngrade } = props;
  return (
    <Canvas
      dpr={profile.dpr}
      frameloop={running ? "always" : "demand"}
      camera={{ position: [0, 0, 6.2], fov: 38 }}
      gl={{ antialias: profile.antialias, alpha: true, powerPreference: "high-performance" }}
      onPointerMissed={() => {
        document.body.style.cursor = "";
      }}
    >
      <PerformanceMonitor onDecline={onDowngrade} flipflops={2} />
      <ambientLight intensity={palette.ambient} />
      <directionalLight position={[3, 4, 5]} intensity={palette.key} />
      <pointLight position={[-3, -1, 3]} intensity={0.6} color={palette.normal} />
      <Figure {...props} />
      {profile.bloom ? (
        <EffectComposer multisampling={0}>
          <Bloom
            intensity={palette.bloomIntensity}
            luminanceThreshold={0.55}
            luminanceSmoothing={0.2}
            mipmapBlur
          />
        </EffectComposer>
      ) : null}
    </Canvas>
  );
}
