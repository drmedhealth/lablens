"use client";

import { Command } from "cmdk";
import {
  Compass,
  FileDown,
  FileUp,
  FlaskConical,
  FolderOpen,
  LineChart,
  ListChecks,
  Monitor,
  Moon,
  Printer,
  Settings,
  Sparkles,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useMemo } from "react";
import { toast } from "sonner";

import { Kbd } from "@/components/ui/Kbd";
import { exportMarkdown, printSummary } from "@/features/export/lib/actions";
import { useHotkeys, type Hotkey } from "@/hooks/useHotkeys";
import { selectActiveReport, useReportStore } from "@/stores/reportStore";
import { selectIsProviderReady, useSettingsStore } from "@/stores/settingsStore";
import { useUiStore, type WorkspaceTab } from "@/stores/uiStore";

interface Action {
  id: string;
  label: string;
  group: "Report" | "Navigate" | "Appearance" | "App";
  icon: LucideIcon;
  shortcut?: string;
  run: () => void;
}

function goToTab(tab: WorkspaceTab) {
  useUiStore.getState().setActiveTab(tab);
  document.getElementById("workspace")?.scrollIntoView({ block: "start" });
}

/** Ctrl/Cmd+K command palette plus global shortcuts. */
export function CommandPalette() {
  const open = useUiStore((s) => s.commandOpen);
  const setOpen = useUiStore((s) => s.setCommandOpen);
  const report = useReportStore(selectActiveReport);
  const { setTheme } = useTheme();

  const hotkeys = useMemo<Hotkey[]>(
    () => [
      {
        key: "k",
        mod: true,
        handler: () => useUiStore.getState().setCommandOpen(!useUiStore.getState().commandOpen),
      },
      { key: ",", mod: true, handler: () => useUiStore.getState().openSettings() },
      { key: "u", handler: () => useUiStore.getState().requestUpload() },
    ],
    [],
  );
  useHotkeys(hotkeys);

  const actions: Action[] = [
    {
      id: "upload",
      label: "Upload a lab report",
      group: "Report",
      icon: FileUp,
      shortcut: "U",
      run: () => useUiStore.getState().requestUpload(),
    },
    {
      id: "demo",
      label: "Open the demo reports",
      group: "Report",
      icon: FlaskConical,
      run: () => {
        useReportStore.getState().setMode("demo");
        goToTab("results");
      },
    },
    {
      id: "mine",
      label: "Show my saved reports",
      group: "Report",
      icon: FolderOpen,
      run: () => {
        useReportStore.getState().setMode("mine");
        goToTab("results");
      },
    },
    {
      id: "ai",
      label: "Generate AI explanations",
      group: "Report",
      icon: Sparkles,
      run: () => {
        if (!selectIsProviderReady(useSettingsStore.getState())) {
          toast.message("Add an API key first", {
            description: "AI explanations need a provider. Settings is open.",
          });
          useUiStore.getState().openSettings();
          return;
        }
        goToTab("insights");
        void useReportStore.getState().generateAIInsights();
      },
    },
    ...(report
      ? ([
          {
            id: "md",
            label: "Download Markdown summary",
            group: "Report",
            icon: FileDown,
            run: () => exportMarkdown(report),
          },
          {
            id: "print",
            label: "Print or save as PDF",
            group: "Report",
            icon: Printer,
            run: () => setTimeout(printSummary, 50),
          },
        ] satisfies Action[])
      : []),
    {
      id: "tab-results",
      label: "Go to results",
      group: "Navigate",
      icon: ListChecks,
      run: () => goToTab("results"),
    },
    {
      id: "tab-insights",
      label: "Go to explanations",
      group: "Navigate",
      icon: Sparkles,
      run: () => goToTab("insights"),
    },
    {
      id: "tab-trends",
      label: "Go to trends",
      group: "Navigate",
      icon: LineChart,
      run: () => goToTab("trends"),
    },
    {
      id: "tab-export",
      label: "Go to doctor questions & export",
      group: "Navigate",
      icon: FileDown,
      run: () => goToTab("export"),
    },
    {
      id: "light",
      label: "Use light theme",
      group: "Appearance",
      icon: Sun,
      run: () => setTheme("light"),
    },
    {
      id: "dark",
      label: "Use dark theme",
      group: "Appearance",
      icon: Moon,
      run: () => setTheme("dark"),
    },
    {
      id: "system",
      label: "Use system theme",
      group: "Appearance",
      icon: Monitor,
      run: () => setTheme("system"),
    },
    {
      id: "guide",
      label: "Show the getting-started guide",
      group: "App",
      icon: Compass,
      run: () => {
        useSettingsStore.getState().setGuideDismissed(false);
        setTimeout(
          () => document.getElementById("guide-title")?.scrollIntoView({ block: "center" }),
          50,
        );
      },
    },
    {
      id: "settings",
      label: "Open settings & API keys",
      group: "App",
      icon: Settings,
      shortcut: "Ctrl ,",
      run: () => useUiStore.getState().openSettings(),
    },
  ];

  const groups = [...new Set(actions.map((a) => a.group))];

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Command palette"
      overlayClassName="fixed inset-0 z-50 bg-[rgb(3_7_18/0.5)] backdrop-blur-[2px]"
      contentClassName="fixed top-[12vh] left-1/2 z-50 w-[min(92vw,560px)] -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-bg-elevated text-fg shadow-2xl"
    >
      <Command.Input
        placeholder="Type a command or search…"
        className="h-12 w-full border-b border-border bg-transparent px-4 text-sm text-fg outline-none placeholder:text-fg-subtle"
      />
      <Command.List className="max-h-[60vh] overflow-y-auto p-2">
        <Command.Empty className="px-3 py-6 text-center text-sm text-fg-muted">
          No matching commands.
        </Command.Empty>
        {groups.map((group) => (
          <Command.Group
            key={group}
            heading={group}
            className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-fg-subtle"
          >
            {actions
              .filter((a) => a.group === group)
              .map((action) => (
                <Command.Item
                  key={action.id}
                  value={action.label}
                  onSelect={() => {
                    setOpen(false);
                    action.run();
                  }}
                  className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-fg-muted data-[selected=true]:bg-accent-soft data-[selected=true]:text-fg"
                >
                  <action.icon aria-hidden className="size-4" />
                  <span className="flex-1">{action.label}</span>
                  {action.shortcut ? <Kbd>{action.shortcut}</Kbd> : null}
                </Command.Item>
              ))}
          </Command.Group>
        ))}
      </Command.List>
    </Command.Dialog>
  );
}
