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

/** Minimal storage interface so the toast logic is testable without a browser. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const VISITED_KEY = "lablens.visited";
const DOWNGRADE_TOAST_KEY = "lablens.lowPowerToastShown";

export function safeStorage(): KeyValueStorage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * Records this visit and returns whether the app had been opened before in this
 * browser. Call once per page load.
 */
export function markVisit(storage: KeyValueStorage | null): boolean {
  try {
    if (!storage) return false;
    const returning = storage.getItem(VISITED_KEY) !== null;
    if (!returning) storage.setItem(VISITED_KEY, "1");
    return returning;
  } catch {
    return false;
  }
}

/**
 * True at most once per browser, and never during the first visit, so the
 * low-power notice doesn't greet new users.
 */
export function shouldAnnounceDowngrade(
  storage: KeyValueStorage | null,
  returningVisitor: boolean,
): boolean {
  try {
    if (!storage || !returningVisitor) return false;
    if (storage.getItem(DOWNGRADE_TOAST_KEY) !== null) return false;
    storage.setItem(DOWNGRADE_TOAST_KEY, "1");
    return true;
  } catch {
    return false;
  }
}
