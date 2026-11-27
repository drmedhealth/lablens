import type { SceneQuality } from "@/lib/domain/schemas";

export interface RenderProfile {
  enabled: boolean;
  dpr: [number, number];
  antialias: boolean;
  bloom: boolean;
  /** Number of instanced blood cells. */
  cellCount: number;
  /** Sphere/capsule segment count. */
  segments: number;
  animate: boolean;
}

const HIGH: RenderProfile = {
  enabled: true,
  dpr: [1, 2],
  antialias: true,
  bloom: true,
  cellCount: 90,
  segments: 48,
  animate: true,
};

const LOW: RenderProfile = {
  enabled: true,
  dpr: [0.75, 1],
  antialias: false,
  bloom: false,
  cellCount: 30,
  segments: 20,
  animate: true,
};

/**
 * Resolves the user's quality setting into concrete render settings.
 * "auto" starts high and drops to low once the FPS monitor reports a decline.
 */
export function resolveRenderProfile(input: {
  quality: SceneQuality;
  autoDowngraded: boolean;
  reducedMotion: boolean;
}): RenderProfile {
  const base =
    input.quality === "off"
      ? { ...LOW, enabled: false }
      : input.quality === "low" || (input.quality === "auto" && input.autoDowngraded)
        ? LOW
        : HIGH;
  return input.reducedMotion ? { ...base, animate: false } : base;
}
