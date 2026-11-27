"use client";

import { MotionConfig } from "framer-motion";
import { ThemeProvider, useTheme } from "next-themes";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "sonner";

import { ConfirmHost } from "@/components/ui/ConfirmHost";

import { ServiceWorkerRegistrar } from "./ServiceWorkerRegistrar";
import { useReportStore } from "@/stores/reportStore";
import { useSettingsStore } from "@/stores/settingsStore";

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      position="bottom-right"
      closeButton
      richColors
      toastOptions={{ className: "font-sans" }}
    />
  );
}

/** Loads persisted settings, key status and saved reports once on the client. */
function ClientBootstrap() {
  useEffect(() => {
    void useSettingsStore.persist.rehydrate();
    useSettingsStore.getState().refreshStoredKeys();
    void useReportStore.getState().hydrate();
  }, []);
  return null;
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <MotionConfig reducedMotion="user">
        <ClientBootstrap />
        {children}
        <ConfirmHost />
        <ServiceWorkerRegistrar />
        <ThemedToaster />
      </MotionConfig>
    </ThemeProvider>
  );
}
