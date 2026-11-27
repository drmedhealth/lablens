"use client";

import { Command, KeyRound, Settings } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Kbd } from "@/components/ui/Kbd";
import { PROVIDER_META } from "@/lib/ai/registry";
import { cn } from "@/lib/utils/cn";
import { selectIsProviderReady, useSettingsStore } from "@/stores/settingsStore";
import { useUiStore } from "@/stores/uiStore";

import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { href: "#workspace", label: "Workspace" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#privacy", label: "Privacy" },
] as const;

export function Header() {
  const openSettings = useUiStore((s) => s.openSettings);
  const setCommandOpen = useUiStore((s) => s.setCommandOpen);
  const ready = useSettingsStore(selectIsProviderReady);
  const keysLoaded = useSettingsStore((s) => s.keysLoaded);
  const provider = useSettingsStore((s) => PROVIDER_META[s.activeProvider].label);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-glass-strong backdrop-blur-xl print:hidden">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-accent px-3 py-2 text-accent-fg focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <a href="#top" aria-label="LabLens home" className="rounded-lg">
          <Logo />
        </a>
        <nav aria-label="Primary" className="ml-6 hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-fg-muted transition-colors hover:bg-surface-muted hover:text-fg"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setCommandOpen(true)}
            className="max-sm:hidden"
            aria-label="Open command palette"
            aria-keyshortcuts="Control+K Meta+K"
          >
            <Command aria-hidden className="size-4" />
            <span className="text-fg-muted">Commands</span>
            <Kbd>Ctrl K</Kbd>
          </Button>
          <ThemeToggle />
          <Button
            variant="secondary"
            size="sm"
            onClick={openSettings}
            aria-label={`Settings. Provider: ${provider}. ${ready ? "Ready" : "API key needed"}`}
          >
            <span className="relative">
              <Settings aria-hidden className="size-4" />
              {keysLoaded ? (
                <span
                  aria-hidden
                  className={cn(
                    "absolute -top-1 -right-1 size-2 rounded-full ring-2 ring-bg-elevated",
                    ready ? "bg-normal" : "bg-high",
                  )}
                />
              ) : null}
            </span>
            <span className="hidden md:inline">{ready ? provider : "Add API key"}</span>
            {!ready && keysLoaded ? <KeyRound aria-hidden className="size-3.5 md:hidden" /> : null}
          </Button>
        </div>
      </div>
    </header>
  );
}
