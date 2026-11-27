import type { BodyOrgan } from "@/lib/domain/organs";

export type Vec3 = [number, number, number];

/** A procedural primitive. `args` are the geometry's size arguments (segments are added at render). */
export interface ShapeSpec {
  kind: "sphere" | "cylinder" | "cone" | "capsule";
  args: number[];
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
}

export interface OrganLayout {
  position: Vec3;
  rotation?: Vec3;
  parts: readonly ShapeSpec[];
}

/**
 * Stylised organ placement inside the body (the figure faces +z, so the
 * body's right side is at negative x on screen).
 */
export const ORGAN_SHAPES: Readonly<Record<Exclude<BodyOrgan, "blood">, OrganLayout>> = {
  heart: {
    position: [0.1, 0.72, 0.12],
    rotation: [0, 0, -0.35],
    parts: [
      { kind: "sphere", args: [0.085], position: [-0.055, 0.03, 0] },
      { kind: "sphere", args: [0.085], position: [0.055, 0.03, 0] },
      { kind: "cone", args: [0.13, 0.19], position: [0, -0.075, 0], rotation: [Math.PI, 0, 0] },
    ],
  },
  liver: {
    position: [-0.2, 0.34, 0.1],
    rotation: [0, 0, 0.25],
    parts: [{ kind: "sphere", args: [0.3], scale: [1, 0.45, 0.55] }],
  },
  kidneys: {
    position: [0, 0.1, -0.12],
    parts: [
      { kind: "sphere", args: [0.1], position: [-0.22, 0, 0], scale: [0.75, 1.25, 0.6] },
      { kind: "sphere", args: [0.1], position: [0.22, 0, 0], scale: [0.75, 1.25, 0.6] },
    ],
  },
  thyroid: {
    position: [0, 1.06, 0.08],
    parts: [
      { kind: "sphere", args: [0.045], position: [-0.045, 0, 0], scale: [0.8, 1.2, 0.7] },
      { kind: "sphere", args: [0.045], position: [0.045, 0, 0], scale: [0.8, 1.2, 0.7] },
    ],
  },
  metabolic: {
    position: [0.1, 0.2, 0.04],
    rotation: [0, 0, Math.PI / 2 - 0.25],
    parts: [{ kind: "capsule", args: [0.045, 0.28] }],
  },
};

/** Closed circulation loop the blood cells travel along. */
export const FLOW_POINTS: readonly Vec3[] = [
  [0.1, 0.72, 0.14],
  [0.32, 1.0, 0.05],
  [0.58, 0.45, 0.05],
  [0.62, -0.25, 0.05],
  [0.24, -0.7, 0.08],
  [0.22, -1.75, 0.06],
  [-0.22, -1.75, 0.06],
  [-0.24, -0.7, 0.08],
  [-0.62, -0.25, 0.05],
  [-0.58, 0.45, 0.05],
  [-0.32, 1.0, 0.05],
  [0, 1.35, 0.12],
];
