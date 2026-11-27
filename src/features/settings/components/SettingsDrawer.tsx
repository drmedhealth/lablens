"use client";

import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  PlugZap,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { TextField } from "@/components/ui/Field";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Switch } from "@/components/ui/Switch";
import { createProvider } from "@/lib/ai";
import { toErrorInfo, type ErrorInfo } from "@/lib/ai/errors";
import { PROVIDER_META } from "@/lib/ai/registry";
import { loadApiKey } from "@/lib/crypto/keyStore";
import {
  PROVIDER_IDS,
  SCENE_QUALITIES,
  type ProviderId,
  type SceneQuality,
} from "@/lib/domain/schemas";
import { EXPLANATION_LANGUAGES, LANGUAGE_CODES, type LanguageCode } from "@/lib/domain/languages";
import { cn } from "@/lib/utils/cn";
import { withArticle } from "@/lib/utils/format";
import { confirmAction } from "@/stores/confirmStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useUiStore } from "@/stores/uiStore";

import { DataSection } from "./DataSection";
import { ProfileSection } from "./ProfileSection";

const TEST_TIMEOUT_MS = 20_000;

const QUALITY_LABELS: Record<SceneQuality, string> = {
  auto: "Auto",
  high: "High",
  low: "Low",
  off: "Off",
};

type TestState =
  | { status: "idle" }
  | { status: "testing" }
  | { status: "ok" }
  | { status: "error"; error: ErrorInfo };

function ProviderPicker({
  value,
  onChange,
}: {
  value: ProviderId;
  onChange: (id: ProviderId) => void;
}) {
  const storedKeys = useSettingsStore((s) => s.storedKeys);
  return (
    <fieldset>
      <legend className="text-sm font-medium text-fg">AI provider</legend>
      <div className="mt-2 grid gap-2">
        {PROVIDER_IDS.map((id) => {
          const meta = PROVIDER_META[id];
          const checked = id === value;
          const configured = !meta.requiresKey || Boolean(storedKeys[id]);
          return (
            <label
              key={id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
                checked
                  ? "border-accent bg-accent-soft"
                  : "border-border bg-surface hover:border-border-strong",
              )}
            >
              <input
                type="radio"
                name="provider"
                value={id}
                checked={checked}
                onChange={() => onChange(id)}
                className="mt-1 accent-accent"
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-sm font-semibold text-fg">
                  {meta.label}
                  {id === "anthropic" ? (
                    <span className="rounded-full bg-violet-soft px-1.5 py-0.5 text-[10px] font-semibold text-violet uppercase">
                      Default
                    </span>
                  ) : null}
                  {configured && meta.requiresKey ? (
                    <CheckCircle2 aria-label="Key saved" className="size-4 text-normal" />
                  ) : null}
                </span>
                <span className="block text-xs text-fg-muted">{meta.note}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function SettingsDrawer() {
  const open = useUiStore((s) => s.settingsOpen);
  const close = useUiStore((s) => s.closeSettings);
  const activeProvider = useSettingsStore((s) => s.activeProvider);
  const config = useSettingsStore((s) => s.providers[s.activeProvider]);
  const hasStoredKey = useSettingsStore((s) => Boolean(s.storedKeys[s.activeProvider]));
  const redactPII = useSettingsStore((s) => s.redactPII);
  const sceneQuality = useSettingsStore((s) => s.sceneQuality);
  const explanationLanguage = useSettingsStore((s) => s.explanationLanguage);
  const {
    setActiveProvider,
    updateProviderConfig,
    resetProviderConfig,
    setRedactPII,
    setSceneQuality,
    setExplanationLanguage,
    storeKey,
    forgetKey,
    clearAllKeys,
  } = useSettingsStore.getState();

  const meta = PROVIDER_META[activeProvider];
  const [keyDraft, setKeyDraft] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [test, setTest] = useState<TestState>({ status: "idle" });
  const testController = useRef<AbortController | null>(null);
  const modelListId = useId();

  useEffect(() => () => testController.current?.abort(), []);

  const switchProvider = (id: ProviderId) => {
    testController.current?.abort();
    setActiveProvider(id);
    setKeyDraft("");
    setTest({ status: "idle" });
  };

  const saveKey = async () => {
    setSaving(true);
    try {
      await storeKey(activeProvider, keyDraft);
      setKeyDraft("");
      toast.success(`${meta.label} key saved`, {
        description: "Encrypted and stored only in this browser.",
      });
    } catch (error) {
      toast.error("Couldn't save the key", { description: toErrorInfo(error).message });
    } finally {
      setSaving(false);
    }
  };

  const testConnection = async () => {
    testController.current?.abort();
    const controller = new AbortController();
    testController.current = controller;
    const timer = setTimeout(() => controller.abort(), TEST_TIMEOUT_MS);
    setTest({ status: "testing" });
    try {
      const apiKey = keyDraft.trim() || (await loadApiKey(activeProvider));
      const provider = await createProvider({
        id: activeProvider,
        apiKey,
        model: config.model,
        baseUrl: config.baseUrl,
      });
      await provider.testConnection(controller.signal);
      setTest({ status: "ok" });
    } catch (error) {
      setTest({ status: "error", error: toErrorInfo(error) });
    } finally {
      clearTimeout(timer);
    }
  };

  const clearKeys = async () => {
    const confirmed = await confirmAction({
      title: "Clear all API keys?",
      description:
        "Every saved key is removed from this browser and the device encryption key is destroyed. You'll need to paste your keys again to analyse reports.",
      confirmLabel: "Clear all keys",
    });
    if (!confirmed) return;
    await clearAllKeys();
    setKeyDraft("");
    setTest({ status: "idle" });
    toast.success("All API keys cleared", {
      description: "The device encryption key was destroyed too.",
    });
  };

  return (
    <Drawer
      open={open}
      onClose={close}
      title="Settings"
      description="Bring your own key. Requests go directly from this browser to the provider you choose."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="danger"
            size="sm"
            leftIcon={<Trash2 aria-hidden className="size-4" />}
            onClick={() => void clearKeys()}
          >
            Clear all keys
          </Button>
          <Button size="sm" onClick={close}>
            Done
          </Button>
        </div>
      }
    >
      <div className="space-y-7">
        <ProviderPicker value={activeProvider} onChange={switchProvider} />

        <section aria-labelledby="provider-config" className="space-y-4">
          <h3 id="provider-config" className="text-sm font-semibold text-fg">
            {meta.label} configuration
          </h3>

          {meta.requiresKey ? (
            <div className="space-y-2">
              <div className="relative">
                <TextField
                  label="API key"
                  type={showKey ? "text" : "password"}
                  autoComplete="off"
                  spellCheck={false}
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                  placeholder={
                    hasStoredKey
                      ? "•••••••• saved (enter a new key to replace)"
                      : meta.keyPlaceholder
                  }
                  className="pr-11"
                  hint={
                    meta.keyUrl ? (
                      <a
                        href={meta.keyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-accent underline"
                      >
                        Get {withArticle(meta.label)} key{" "}
                        <ExternalLink aria-hidden className="size-3" />
                      </a>
                    ) : null
                  }
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? "Hide key" : "Show key"}
                  className="absolute top-[30px] right-2 grid size-8 place-items-center rounded-lg text-fg-muted hover:text-fg"
                >
                  {showKey ? (
                    <EyeOff aria-hidden className="size-4" />
                  ) : (
                    <Eye aria-hidden className="size-4" />
                  )}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  loading={saving}
                  disabled={!keyDraft.trim()}
                  leftIcon={<KeyRound aria-hidden className="size-4" />}
                  onClick={() => void saveKey()}
                >
                  Save key
                </Button>
                {hasStoredKey ? (
                  <Button size="sm" variant="ghost" onClick={() => void forgetKey(activeProvider)}>
                    Remove saved key
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}

          <TextField
            label="Model"
            value={config.model}
            list={modelListId}
            onChange={(e) => updateProviderConfig(activeProvider, { model: e.target.value })}
            hint={`Default: ${meta.defaultModel}. Use a vision-capable model.`}
            error={config.model.trim() ? null : "Model name is required"}
          />
          <datalist id={modelListId}>
            {meta.modelHints.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>

          {activeProvider === "ollama" ? (
            <TextField
              label="Base URL"
              value={config.baseUrl ?? ""}
              onChange={(e) => updateProviderConfig("ollama", { baseUrl: e.target.value })}
              placeholder={meta.defaultBaseUrl ?? ""}
              hint={
                <>
                  Start Ollama with <code className="font-mono">OLLAMA_ORIGINS</code> set to this
                  site&apos;s origin so the browser may call it.
                </>
              }
            />
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              loading={test.status === "testing"}
              leftIcon={<PlugZap aria-hidden className="size-4" />}
              onClick={() => void testConnection()}
            >
              Test connection
            </Button>
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<RotateCcw aria-hidden className="size-4" />}
              onClick={() => resetProviderConfig(activeProvider)}
            >
              Reset defaults
            </Button>
          </div>
          <div aria-live="polite">
            {test.status === "ok" ? (
              <p className="flex items-center gap-2 text-sm font-medium text-normal">
                <CheckCircle2 aria-hidden className="size-4" /> Connected to {meta.label}.
              </p>
            ) : null}
            {test.status === "error" ? (
              <ErrorPanel
                title="Connection failed"
                message={test.error.message}
                hint={test.error.hint}
              />
            ) : null}
          </div>
        </section>

        <section aria-labelledby="privacy-settings" className="space-y-4">
          <h3 id="privacy-settings" className="text-sm font-semibold text-fg">
            Privacy
          </h3>
          <Switch
            checked={redactPII}
            onChange={setRedactPII}
            label="Try to remove identifiers (best-effort)"
            description="Removes labelled identifiers (name, date of birth, IDs) from text PDFs on your device before sending. It can miss unlabelled or unfamiliar ones, and can't redact photos or scans."
          />
          <p className="text-xs text-fg-muted">
            Keys are encrypted with AES-GCM using a non-extractable key generated on this device and
            kept in IndexedDB. They are never sent to LabLens, only to the provider you call.
          </p>
        </section>

        <section aria-labelledby="explanation-settings" className="space-y-3">
          <h3 id="explanation-settings" className="text-sm font-semibold text-fg">
            Explanations
          </h3>
          <div className="space-y-1.5">
            <label htmlFor="explanation-language" className="block text-sm font-medium text-fg">
              Explanation language
            </label>
            <select
              id="explanation-language"
              value={explanationLanguage}
              onChange={(e) => setExplanationLanguage(e.target.value as LanguageCode)}
              className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-fg"
            >
              {LANGUAGE_CODES.map((code) => (
                <option key={code} value={code}>
                  {EXPLANATION_LANGUAGES[code]}
                </option>
              ))}
            </select>
            <p className="text-xs text-fg-muted">
              AI explanations, the overview and doctor questions are written in this language.
              Offline-library explanations stay in English. The app itself is in English.
            </p>
          </div>
        </section>

        {/* Mounted only while open: drafts start from the saved (hydrated) profile, and the
            locale-based unit default is never rendered on the server. */}
        {open ? <ProfileSection /> : null}

        <section aria-labelledby="display-settings" className="space-y-3">
          <h3 id="display-settings" className="text-sm font-semibold text-fg">
            3D quality
          </h3>
          <SegmentedControl<SceneQuality>
            label="3D quality"
            value={sceneQuality}
            onChange={setSceneQuality}
            options={SCENE_QUALITIES.map((q) => ({ value: q, label: QUALITY_LABELS[q] }))}
          />
          <p className="text-xs text-fg-muted">
            Auto lowers effects when the frame rate drops. Off shows a flat illustration.
          </p>
        </section>

        <DataSection />
      </div>
    </Drawer>
  );
}
