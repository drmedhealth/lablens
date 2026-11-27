import { useCallback, useState } from "react";

/** Tracks an element's content width with ResizeObserver (falls back to `initial`). */
export function useElementWidth<T extends HTMLElement>(initial: number) {
  const [width, setWidth] = useState(initial);
  const ref = useCallback((node: T | null) => {
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(240, Math.round(entry.contentRect.width)));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}
