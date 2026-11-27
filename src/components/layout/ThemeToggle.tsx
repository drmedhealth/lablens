"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { SegmentedControl, type SegmentOption } from "@/components/ui/SegmentedControl";
import { useIsClient } from "@/hooks/useIsClient";

type ThemeChoice = "light" | "dark" | "system";

const OPTIONS: readonly SegmentOption<ThemeChoice>[] = [
  {
    value: "light",
    label: "Light theme",
    icon: <Sun aria-hidden className="size-4" />,
    iconOnly: true,
  },
  {
    value: "dark",
    label: "Dark theme",
    icon: <Moon aria-hidden className="size-4" />,
    iconOnly: true,
  },
  {
    value: "system",
    label: "System theme",
    icon: <Monitor aria-hidden className="size-4" />,
    iconOnly: true,
  },
];

function isThemeChoice(value: string | undefined): value is ThemeChoice {
  return value === "light" || value === "dark" || value === "system";
}

/** Light / dark / system theme switch. Persisted by next-themes in localStorage. */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const isClient = useIsClient();
  const value: ThemeChoice = isClient && isThemeChoice(theme) ? theme : "system";
  return (
    <SegmentedControl
      label="Colour theme"
      options={OPTIONS}
      value={value}
      onChange={setTheme}
      size="sm"
    />
  );
}
