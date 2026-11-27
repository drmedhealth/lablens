"use client";

import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils/cn";

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
  badge?: ReactNode;
}

export function tabId(prefix: string, id: string): string {
  return `${prefix}-tab-${id}`;
}

export function panelId(prefix: string, id: string): string {
  return `${prefix}-panel-${id}`;
}

/** Which sides of a horizontally scrollable element have hidden content. */
export function overflowSides(el: {
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
}): { left: boolean; right: boolean } {
  const max = el.scrollWidth - el.clientWidth;
  return { left: el.scrollLeft > 1, right: max - el.scrollLeft > 1 };
}

/**
 * WAI-ARIA tablist with arrow/Home/End navigation and an animated indicator.
 * When the tabs overflow (small screens), arrow buttons show which side has
 * more tabs, and the active tab is always scrolled into view.
 */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  label,
  idPrefix,
}: {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  idPrefix: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const next = overflowSides(el);
    setOverflow((prev) => (prev.left === next.left && prev.right === next.right ? prev : next));
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure]);

  // Keep the selected tab visible when it changes (e.g. from the command palette).
  useEffect(() => {
    const index = items.findIndex((item) => item.id === value);
    const tab = refs.current[index];
    const list = listRef.current;
    if (!tab || !list || list.scrollWidth <= list.clientWidth) return;
    const left = tab.offsetLeft - list.offsetLeft;
    const target = left - (list.clientWidth - tab.offsetWidth) / 2;
    list.scrollTo?.({ left: Math.max(0, target), behavior: "smooth" });
  }, [items, value]);

  const scrollBy = (direction: -1 | 1) => {
    const list = listRef.current;
    list?.scrollBy?.({ left: direction * list.clientWidth * 0.7, behavior: "smooth" });
  };

  const focusTab = (index: number) => {
    const item = items[index];
    if (!item) return;
    onChange(item.id);
    refs.current[index]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const last = items.length - 1;
    const map: Record<string, number> = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    };
    const next = map[event.key];
    if (next === undefined) return;
    event.preventDefault();
    focusTab(next);
  };

  return (
    <div className="relative">
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        onScroll={measure}
        className="no-scrollbar flex w-full gap-1 overflow-x-auto rounded-2xl border border-border bg-surface-muted p-1"
      >
        {items.map((item, index) => {
          const selected = item.id === value;
          return (
            <button
              key={item.id}
              ref={(el) => {
                refs.current[index] = el;
              }}
              id={tabId(idPrefix, item.id)}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={panelId(idPrefix, item.id)}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(item.id)}
              onKeyDown={(e) => onKeyDown(e, index)}
              className={cn(
                "relative flex h-10 min-w-fit flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium transition-colors",
                selected ? "text-fg" : "text-fg-muted hover:text-fg",
              )}
            >
              {selected ? (
                <motion.span
                  layoutId={`${idPrefix}-indicator`}
                  aria-hidden
                  className="absolute inset-0 rounded-xl bg-surface shadow-card"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              ) : null}
              <span className="relative flex items-center gap-2">
                {item.icon}
                {item.label}
                {item.badge}
              </span>
            </button>
          );
        })}
      </div>
      {overflow.left ? (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={() => scrollBy(-1)}
          className="absolute inset-y-1 left-1 grid w-8 place-items-center rounded-xl border border-border bg-surface text-fg-muted shadow-card"
        >
          <ChevronLeft className="size-4" />
        </button>
      ) : null}
      {overflow.right ? (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          data-testid="tabs-more-right"
          onClick={() => scrollBy(1)}
          className="absolute inset-y-1 right-1 grid w-8 place-items-center rounded-xl border border-border bg-surface text-fg-muted shadow-card"
        >
          <ChevronRight className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
