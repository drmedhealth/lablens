"use client";

import { useReducedMotion } from "framer-motion";
import { useTheme } from "next-themes";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { Skeleton } from "@/components/ui/Skeleton";
import { useIsClient } from "@/hooks/useIsClient";
import { computeOrganActivity, type BodyOrgan } from "@/lib/domain/organs";
import { selectActiveReport, useReportStore } from "@/stores/reportStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useUiStore } from "@/stores/uiStore";

import { SCENE_PALETTES } from "../lib/palette";
import {
  markVisit,
  resolveRenderProfile,
  safeStorage,
  shouldAnnounceDowngrade,
} from "../lib/quality";
import { OrganLegend } from "./OrganLegend";
import { StaticBody } from "./StaticBody";

const BodyCanvas = dynamic(() => import("./BodyCanvas"), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-3xl" />,
});

let webglSupport: boolean | null = null;

/** Whether this browser had opened LabLens before this page load (computed once). */
let returningVisitor: boolean | null = null;
function isReturningVisitor(): boolean {
  returningVisitor ??= markVisit(safeStorage());
  return returningVisitor;
}
function supportsWebGL(): boolean {
  if (webglSupport === null) {
    try {
      const canvas = document.createElement("canvas");
      webglSupport = Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
    } catch {
      webglSupport = false;
    }
  }
  return webglSupport;
}

/** Interactive 3D body whose organs glow according to the active report's abnormal markers. */
export function BodyScene() {
  const report = useReportStore(selectActiveReport);
  const quality = useSettingsStore((s) => s.sceneQuality);
  const organFilter = useUiStore((s) => s.organFilter);
  const setOrganFilter = useUiStore((s) => s.setOrganFilter);
  const { resolvedTheme } = useTheme();
  const reducedMotion = useReducedMotion() ?? false;
  const isClient = useIsClient();
  const [autoDowngraded, setAutoDowngraded] = useState(false);
  const [inView, setInView] = useState(true);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    isReturningVisitor();
  }, []);

  const activity = useMemo(() => computeOrganActivity(report?.markers ?? []), [report]);
  const palette = SCENE_PALETTES[resolvedTheme === "light" ? "light" : "dark"];
  const profile = resolveRenderProfile({ quality, autoDowngraded, reducedMotion });
  const selected = organFilter && organFilter !== "other" ? organFilter : null;
  const canRender = isClient && profile.enabled && supportsWebGL();

  useEffect(() => {
    const el = container.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry?.isIntersecting ?? true),
      {
        rootMargin: "100px",
      },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleSelect = (organ: BodyOrgan) => setOrganFilter(organFilter === organ ? null : organ);

  const handleDowngrade = () => {
    if (quality !== "auto" || autoDowngraded) return;
    setAutoDowngraded(true);
    // The "Low-power mode" badge always shows; the toast appears at most once,
    // and never on a first visit.
    if (shouldAnnounceDowngrade(safeStorage(), isReturningVisitor())) {
      toast.info("3D quality lowered", {
        description: "LabLens reduced effects to keep things smooth.",
      });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div
        ref={container}
        className="glass relative aspect-[4/5] w-full overflow-hidden rounded-3xl sm:aspect-square lg:aspect-[4/5]"
      >
        <p id="body-scene-desc" className="sr-only">
          Stylised 3D body. Organs glow when related markers are outside the reference range. Use
          the organ buttons below to filter results.
        </p>
        {canRender ? (
          <ErrorBoundary fallback={() => <StaticBody activity={activity} />}>
            <div aria-hidden className="size-full">
              <BodyCanvas
                activity={activity}
                palette={palette}
                profile={profile}
                running={inView && profile.animate}
                selected={selected}
                onSelect={handleSelect}
                onDowngrade={handleDowngrade}
              />
            </div>
          </ErrorBoundary>
        ) : (
          <StaticBody activity={activity} />
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between p-4">
          <span className="glass rounded-full px-3 py-1 text-xs font-medium text-fg-muted">
            {report ? `Report · ${report.date}` : "No report selected"}
          </span>
          {autoDowngraded && quality === "auto" ? (
            <span className="glass rounded-full px-3 py-1 text-xs text-fg-muted">
              Low-power mode
            </span>
          ) : null}
        </div>
      </div>
      <OrganLegend activity={activity} selected={selected} onSelect={handleSelect} />
    </div>
  );
}
