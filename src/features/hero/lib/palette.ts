import type { OrganActivity } from "@/lib/domain/organs";

/** Solid colours for the 3D scene, tuned separately for light and dark themes. */
export interface ScenePalette {
  body: string;
  bodyOpacity: number;
  /** How strongly the body edges light up (rim light). */
  rimStrength: number;
  organIdle: string;
  normal: string;
  low: string;
  high: string;
  severe: string;
  ambient: number;
  key: number;
  bloomIntensity: number;
  /** Additive blending glows on dark backgrounds but disappears on light ones. */
  additive: boolean;
}

export const SCENE_PALETTES: Readonly<Record<"light" | "dark", ScenePalette>> = {
  dark: {
    body: "#2dd4cf",
    bodyOpacity: 0.05,
    rimStrength: 0.6,
    organIdle: "#5b6b8c",
    normal: "#2dd4cf",
    low: "#7cb5ff",
    high: "#fbbf24",
    severe: "#ff6b6b",
    ambient: 0.35,
    key: 1.2,
    bloomIntensity: 0.85,
    additive: true,
  },
  light: {
    body: "#0b7285",
    bodyOpacity: 0.06,
    rimStrength: 0.32,
    organIdle: "#94a3b8",
    normal: "#0b7285",
    low: "#1c5fc7",
    high: "#d97706",
    severe: "#dc2626",
    ambient: 0.75,
    key: 1.4,
    bloomIntensity: 0.35,
    additive: false,
  },
};

/** Picks the glow colour for an organ from its activity. */
export function organColor(activity: OrganActivity, palette: ScenePalette): string {
  if (activity.severity === "none") return palette.normal;
  if (activity.severity === "severe") return palette.severe;
  return activity.direction === "low" ? palette.low : palette.high;
}
