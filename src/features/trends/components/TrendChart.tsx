"use client";

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { StatusBadge } from "@/components/ui/StatusBadge";
import { useElementWidth } from "@/hooks/useElementWidth";
import type { MarkerStatus } from "@/lib/domain/schemas";
import type { TrendSeries } from "@/lib/domain/trends";
import { formatDate, formatNumber, formatShortDate } from "@/lib/utils/format";

import {
  computeDomain,
  nearestIndex,
  scaleDates,
  scaleY,
  type ChartBox,
} from "../lib/chartGeometry";

const CHART_HEIGHT = 280;

/** The chart is drawn at its real pixel width so text and marks keep their size. */
function chartBox(width: number): ChartBox {
  return { width, height: CHART_HEIGHT, padding: { top: 20, right: 16, bottom: 32, left: 44 } };
}

function pointColor(status: MarkerStatus): string {
  switch (status) {
    case "low":
      return "var(--status-low)";
    case "high":
    case "abnormal":
      return "var(--status-high)";
    case "normal":
      return "var(--status-normal)";
    case "unknown":
      return "var(--status-unknown)";
  }
}

/**
 * Single-series line chart with the reference range drawn as a band.
 * Hover (or arrow keys) moves a crosshair that snaps to the nearest report.
 */
export function TrendChart({ series }: { series: TrendSeries }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const [containerRef, width] = useElementWidth<HTMLDivElement>(640);
  const titleId = useId();
  const BOX = chartBox(width);

  const values = series.points.map((p) => p.value);
  const domain = computeDomain(values, series.referenceLow, series.referenceHigh);
  const xs = scaleDates(
    series.points.map((p) => p.date),
    BOX,
  );
  const ys = values.map((v) => scaleY(v, domain, BOX));
  const path = xs
    .map((x, i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${(ys[i] ?? 0).toFixed(1)}`)
    .join(" ");

  const bandTop = scaleY(series.referenceHigh ?? domain.max, domain, BOX);
  const bandBottom = scaleY(series.referenceLow ?? domain.min, domain, BOX);
  const plotLeft = BOX.padding.left;
  const plotRight = BOX.width - BOX.padding.right;
  const hasBand = series.referenceLow != null || series.referenceHigh != null;

  const onPointerMove = (event: PointerEvent<SVGRectElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * BOX.width;
    setActive(nearestIndex(xs, x));
  };

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const last = series.points.length - 1;
    if (event.key === "ArrowRight") setActive((i) => Math.min(last, (i ?? -1) + 1));
    else if (event.key === "ArrowLeft") setActive((i) => Math.max(0, (i ?? last + 1) - 1));
    else if (event.key === "Escape") setActive(null);
    else return;
    event.preventDefault();
  };

  const activePoint = active == null ? null : series.points[active];
  const activeX = active == null ? 0 : (xs[active] ?? 0);
  const unit = series.unit ? ` ${series.unit}` : "";

  return (
    <div ref={containerRef} className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${BOX.width} ${BOX.height}`}
        width="100%"
        height={BOX.height}
        className="touch-none overflow-visible"
        role="img"
        aria-labelledby={titleId}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onBlur={() => setActive(null)}
      >
        <title id={titleId}>
          {`${series.label} over time: ${series.points
            .map((p) => `${formatDate(p.date)} ${formatNumber(p.value)}${unit}`)
            .join(", ")}. Use left and right arrow keys to inspect values.`}
        </title>

        {domain.ticks.map((tick) => {
          const y = scaleY(tick, domain, BOX);
          return (
            <g key={tick}>
              <line
                x1={plotLeft}
                x2={plotRight}
                y1={y}
                y2={y}
                stroke="var(--chart-grid)"
                strokeWidth={1}
              />
              <text
                x={plotLeft - 8}
                y={y}
                dy="0.32em"
                textAnchor="end"
                fontSize={11}
                fill="var(--fg-muted)"
              >
                {formatNumber(tick)}
              </text>
            </g>
          );
        })}

        {hasBand ? (
          <g>
            <rect
              x={plotLeft}
              width={plotRight - plotLeft}
              y={Math.min(bandTop, bandBottom)}
              height={Math.abs(bandBottom - bandTop)}
              fill="var(--chart-band)"
            />
            <text
              x={plotLeft + 8}
              y={Math.min(bandTop, bandBottom) + 14}
              fontSize={11}
              fill="var(--fg-muted)"
            >
              Reference range
            </text>
          </g>
        ) : null}

        {series.points.map((p, i) => (
          <text
            key={p.reportId}
            x={xs[i]}
            y={BOX.height - 10}
            textAnchor={i === 0 ? "start" : i === series.points.length - 1 ? "end" : "middle"}
            fontSize={11}
            fill="var(--fg-muted)"
          >
            {formatShortDate(p.date)}
          </text>
        ))}

        <path
          d={path}
          fill="none"
          stroke="var(--chart-line)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {activePoint ? (
          <line
            x1={activeX}
            x2={activeX}
            y1={BOX.padding.top}
            y2={BOX.height - BOX.padding.bottom}
            stroke="var(--fg-subtle)"
            strokeWidth={1}
          />
        ) : null}

        {series.points.map((p, i) => (
          <circle
            key={p.reportId}
            cx={xs[i]}
            cy={ys[i]}
            r={active === i ? 6 : 4.5}
            fill={pointColor(p.status)}
            stroke="var(--surface)"
            strokeWidth={2}
          />
        ))}

        <rect
          x={plotLeft - 12}
          y={0}
          width={plotRight - plotLeft + 24}
          height={BOX.height}
          fill="transparent"
          onPointerMove={onPointerMove}
          onPointerLeave={() => setActive(null)}
        />
      </svg>

      {activePoint ? (
        <div
          role="status"
          className="pointer-events-none absolute top-2 z-10 rounded-xl border border-border bg-glass-strong px-3 py-2 text-xs shadow-lg backdrop-blur"
          // Sit beside the crosshair, flipping sides so the hovered point stays visible.
          style={
            activeX > BOX.width / 2 ? { right: BOX.width - activeX + 12 } : { left: activeX + 12 }
          }
        >
          <p className="text-sm font-semibold text-fg tabular-nums">
            {formatNumber(activePoint.value)}
            {unit}
          </p>
          <p className="text-fg-muted">{formatDate(activePoint.date)}</p>
          <StatusBadge status={activePoint.status} severity="none" className="mt-1" />
        </div>
      ) : null}
    </div>
  );
}
