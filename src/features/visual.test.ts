import { describe, expect, it } from "vitest";

import { organColor, SCENE_PALETTES } from "@/features/hero/lib/palette";
import { resolveRenderProfile } from "@/features/hero/lib/quality";
import {
  computeDomain,
  nearestIndex,
  scaleDates,
  scaleY,
  type ChartBox,
} from "@/features/trends/lib/chartGeometry";
import type { OrganActivity } from "@/lib/domain/organs";

describe("resolveRenderProfile", () => {
  it("starts high on auto and downgrades after an FPS decline", () => {
    expect(
      resolveRenderProfile({ quality: "auto", autoDowngraded: false, reducedMotion: false }).bloom,
    ).toBe(true);
    const low = resolveRenderProfile({
      quality: "auto",
      autoDowngraded: true,
      reducedMotion: false,
    });
    expect(low).toMatchObject({ bloom: false, antialias: false });
    expect(low.cellCount).toBeLessThan(50);
  });

  it("disables rendering when off and animation for reduced motion", () => {
    expect(
      resolveRenderProfile({ quality: "off", autoDowngraded: false, reducedMotion: false }).enabled,
    ).toBe(false);
    expect(
      resolveRenderProfile({ quality: "high", autoDowngraded: true, reducedMotion: true }),
    ).toMatchObject({
      bloom: true,
      animate: false,
    });
  });
});

describe("organColor", () => {
  const base: OrganActivity = {
    organ: "liver",
    severity: "mild",
    intensity: 0.45,
    direction: "high",
    abnormalMarkers: ["ALT"],
    totalMarkers: 3,
  };
  it("maps direction and severity to theme colours", () => {
    const p = SCENE_PALETTES.dark;
    expect(organColor(base, p)).toBe(p.high);
    expect(organColor({ ...base, direction: "low" }, p)).toBe(p.low);
    expect(organColor({ ...base, severity: "severe" }, p)).toBe(p.severe);
    expect(organColor({ ...base, severity: "none" }, p)).toBe(p.normal);
  });
});

describe("chart geometry", () => {
  const box: ChartBox = {
    width: 100,
    height: 100,
    padding: { top: 0, right: 0, bottom: 0, left: 0 },
  };

  it("covers values and the reference range with nice ticks", () => {
    const domain = computeDomain([41, 52, 68], 7, 56);
    expect(domain.min).toBeLessThanOrEqual(7);
    expect(domain.max).toBeGreaterThanOrEqual(68);
    expect(domain.ticks[0]).toBe(domain.min);
    expect(domain.ticks.at(-1)).toBe(domain.max);
  });

  it("pads a flat series", () => {
    const domain = computeDomain([5, 5], null, null);
    expect(domain.max).toBeGreaterThan(domain.min);
  });

  it("maps values and dates to pixels", () => {
    expect(scaleY(0, { min: 0, max: 10 }, box)).toBe(100);
    expect(scaleY(10, { min: 0, max: 10 }, box)).toBe(0);
    expect(scaleDates(["2026-01-01", "2026-01-11", "2026-01-21"], box)).toEqual([0, 50, 100]);
    expect(nearestIndex([0, 50, 100], 70)).toBe(1);
  });
});

describe("low-power toast", () => {
  function memoryStorage() {
    const map = new Map<string, string>();
    return {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
    };
  }

  it("never shows on a first visit and at most once afterwards", async () => {
    const { markVisit, shouldAnnounceDowngrade } = await import("./hero/lib/quality");
    const storage = memoryStorage();
    const first = markVisit(storage);
    expect(first).toBe(false);
    expect(shouldAnnounceDowngrade(storage, first)).toBe(false);

    const second = markVisit(storage);
    expect(second).toBe(true);
    expect(shouldAnnounceDowngrade(storage, second)).toBe(true);
    expect(shouldAnnounceDowngrade(storage, markVisit(storage))).toBe(false);
    expect(shouldAnnounceDowngrade(null, true)).toBe(false);
  });
});

describe("getting-started guide progress", () => {
  it("tracks demo, key and upload steps", async () => {
    const { guideProgress } = await import("./onboarding/components/GettingStarted");
    expect(guideProgress({ demoExplored: false, providerReady: false, savedReports: 0 })).toEqual({
      demo: false,
      key: false,
      upload: false,
    });
    expect(guideProgress({ demoExplored: true, providerReady: false, savedReports: 0 })).toEqual({
      demo: true,
      key: false,
      upload: false,
    });
    expect(guideProgress({ demoExplored: false, providerReady: true, savedReports: 2 })).toEqual({
      demo: true,
      key: true,
      upload: true,
    });
  });
});
