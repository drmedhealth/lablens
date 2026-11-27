export interface ChartBox {
  width: number;
  height: number;
  padding: { top: number; right: number; bottom: number; left: number };
}

export interface ValueDomain {
  min: number;
  max: number;
}

/** Rounds a step to 1, 2, 2.5 or 5 × 10^n. */
function niceStep(rawStep: number): number {
  if (rawStep <= 0 || !Number.isFinite(rawStep)) return 1;
  const exponent = Math.floor(Math.log10(rawStep));
  const fraction = rawStep / 10 ** exponent;
  const nice =
    fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
  return nice * 10 ** exponent;
}

/** Value domain covering every point and the reference range, padded to nice ticks. */
export function computeDomain(
  values: readonly number[],
  referenceLow: number | null,
  referenceHigh: number | null,
  tickCount = 4,
): ValueDomain & { ticks: number[] } {
  const all = [
    ...values,
    ...(referenceLow != null ? [referenceLow] : []),
    ...(referenceHigh != null ? [referenceHigh] : []),
  ];
  let min = Math.min(...all);
  let max = Math.max(...all);
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1;
    min -= pad;
    max += pad;
  }
  const step = niceStep((max - min) / tickCount);
  const niceMin = Math.floor(min / step) * step;
  const niceMax = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = niceMin; v <= niceMax + step / 2; v += step) ticks.push(Number(v.toFixed(10)));
  return { min: niceMin, max: niceMax, ticks };
}

export function scaleY(value: number, domain: ValueDomain, box: ChartBox): number {
  const inner = box.height - box.padding.top - box.padding.bottom;
  const t = (value - domain.min) / (domain.max - domain.min || 1);
  return box.padding.top + inner * (1 - t);
}

/** Positions points by actual date so uneven gaps between reports read correctly. */
export function scaleDates(dates: readonly string[], box: ChartBox): number[] {
  const times = dates.map((d) => new Date(`${d}T00:00:00`).getTime());
  const first = Math.min(...times);
  const last = Math.max(...times);
  const inner = box.width - box.padding.left - box.padding.right;
  if (last === first) return times.map(() => box.padding.left + inner / 2);
  return times.map((t) => box.padding.left + ((t - first) / (last - first)) * inner);
}

/** Index of the x position closest to `x`. */
export function nearestIndex(xs: readonly number[], x: number): number {
  let best = 0;
  xs.forEach((value, i) => {
    if (Math.abs(value - x) < Math.abs((xs[best] ?? Infinity) - x)) best = i;
  });
  return best;
}
