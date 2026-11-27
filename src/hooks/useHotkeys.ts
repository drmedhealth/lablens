import { useEffect } from "react";

export interface Hotkey {
  /** Lower-case key, e.g. "k" or ",". */
  key: string;
  /** Requires Ctrl (Windows/Linux) or Cmd (macOS). */
  mod?: boolean;
  handler: () => void;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/** Registers global keyboard shortcuts. Non-modifier keys are ignored while typing. */
export function useHotkeys(hotkeys: readonly Hotkey[]): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      for (const hotkey of hotkeys) {
        if (event.key.toLowerCase() !== hotkey.key) continue;
        if (Boolean(hotkey.mod) !== mod) continue;
        if (!hotkey.mod && isTypingTarget(event.target)) continue;
        event.preventDefault();
        hotkey.handler();
        return;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hotkeys]);
}
