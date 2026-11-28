"use client";

import { Command, KeyRound, Menu, Settings, Star, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Kbd } from "@/components/ui/Kbd";
import { PROVIDER_META } from "@/lib/ai/registry";
import { SITE } from "@/lib/config/site";
import { cn } from "@/lib/utils/cn";
import { selectIsProviderReady, useSettingsStore } from "@/stores/settingsStore";
import { useUiStore } from "@/stores/uiStore";

import { GithubMark } from "./GithubMark";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

export const NAV = [
  { href: "/#workspace", label: "Workspace" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/privacy", label: "Privacy" },
  { href: "/support", label: "Support" },
] as const;

const LINK =
  "rounded-lg px-3 py-2 text-sm font-medium text-fg-muted transition-colors hover:bg-surface-muted hover:text-fg";

/**
 * Site header. `app` (the home page) adds the command palette and Settings;
 * content pages get navigation, theme and the GitHub link only. Below `lg` the
 * navigation moves into a disclosure menu.
 */
export function Header({ variant = "app" }: { variant?: "app" | "page" }) {
  const openSettings = useUiStore((s) => s.openSettings);
  const setCommandOpen = useUiStore((s) => s.setCommandOpen);
  const ready = useSettingsStore(selectIsProviderReady);
  const keysLoaded = useSettingsStore((s) => s.keysLoaded);
  const provider = useSettingsStore((s) => PROVIDER_META[s.activeProvider].label);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const menuButton = useRef<HTMLButtonElement>(null);
  const isApp = variant === "app";

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    const onResize = () => {
      if (window.matchMedia("(min-width: 1024px)").matches) setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [menuOpen]);

  const close = () => setMenuOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-glass-strong backdrop-blur-xl print:hidden">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-accent px-3 py-2 text-accent-fg focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
        <Link href="/" aria-label="LabLens home" className="shrink-0 rounded-lg">
          <Logo compact />
        </Link>
        <nav aria-label="Primary" className="ml-6 hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className={LINK}>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <a
            href={SITE.repoUrl}
            target="_blank"
            rel="noreferrer"
            className="hidden h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg xl:inline-flex"
          >
            <GithubMark />
            <Star aria-hidden className="size-3.5" />
            Star on GitHub
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          {isApp ? (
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
          ) : null}
          <ThemeToggle />
          {isApp ? (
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
              {!ready && keysLoaded ? (
                <KeyRound aria-hidden className="size-3.5 max-sm:hidden md:hidden" />
              ) : null}
            </Button>
          ) : null}
          <Button
            ref={menuButton}
            variant="secondary"
            size="sm"
            className="lg:hidden"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-label="Menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? (
              <X aria-hidden className="size-4" />
            ) : (
              <Menu aria-hidden className="size-4" />
            )}
          </Button>
        </div>
      </div>

      <nav
        id={menuId}
        aria-label="Menu"
        hidden={!menuOpen}
        className="border-t border-border bg-bg-elevated lg:hidden"
      >
        <ul className="mx-auto grid max-w-7xl gap-1 px-4 py-3 sm:px-6">
          {NAV.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className={cn(LINK, "block py-3")} onClick={close}>
                {item.label}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/terms" className={cn(LINK, "block py-3")} onClick={close}>
              Terms &amp; accessibility
            </Link>
          </li>
          {isApp ? (
            <li>
              <button
                type="button"
                className={cn(LINK, "block w-full py-3 text-left")}
                onClick={() => {
                  close();
                  setCommandOpen(true);
                }}
              >
                Commands
              </button>
            </li>
          ) : null}
          <li>
            <a
              href={SITE.repoUrl}
              target="_blank"
              rel="noreferrer"
              className={cn(LINK, "flex items-center gap-2 py-3")}
            >
              <GithubMark />
              Star on GitHub
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </li>
        </ul>
      </nav>
    </header>
  );
}
