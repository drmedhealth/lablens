"use client";

import { useId, useState } from "react";

import { TextField } from "@/components/ui/Field";
import { PROVIDER_META } from "@/lib/ai/registry";
import type { ProviderId } from "@/lib/domain/schemas";
import { useSettingsStore } from "@/stores/settingsStore";

export const CUSTOM_MODEL = "__custom__";

/**
 * Model choice for one provider: a real <select> of known models plus "Custom model…",
 * which reveals a free-text field. A <datalist> was used before, but browsers only suggest
 * entries matching the current text, so users saw just the default.
 */
export function ModelPicker({ id }: { id: ProviderId }) {
  const meta = PROVIDER_META[id];
  const model = useSettingsStore((s) => s.providers[id].model);
  const updateProviderConfig = useSettingsStore((s) => s.updateProviderConfig);
  const selectId = useId();
  const known = meta.modelOptions.some((o) => o.id === model);
  // Set while the user is entering a custom id: the model selected when they picked
  // "Custom model…" and the text typed since. The field stays open while the stored model is
  // one of the two, even if the text passes through a listed id (e.g. "gpt-5.4-mini" on the
  // way to "gpt-5.4-mini-ft"), and collapses when "Defaults" or another control sets a
  // different listed id.
  const [custom, setCustom] = useState<{ from: string; text: string } | null>(null);
  const editingCustom = custom !== null && (model === custom.text || model === custom.from);
  const showCustom = !known || editingCustom;

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <label htmlFor={selectId} className="block text-sm font-medium text-fg">
          Model
        </label>
        <select
          id={selectId}
          aria-describedby={`${selectId}-hint`}
          value={showCustom ? CUSTOM_MODEL : model}
          onChange={(e) => {
            const next = e.target.value;
            if (next === CUSTOM_MODEL) {
              setCustom({ from: model, text: "" });
              return;
            }
            setCustom(null);
            updateProviderConfig(id, { model: next });
          }}
          className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-fg transition-colors hover:border-border-strong focus-visible:border-focus"
        >
          {meta.modelOptions.map((o) => (
            <option key={o.id} value={o.id}>
              {o.id} ({o.note})
            </option>
          ))}
          <option value={CUSTOM_MODEL}>Custom model…</option>
        </select>
        <p id={`${selectId}-hint`} className="text-xs text-fg-muted">
          Default: {meta.defaultModel}. Lab reports are photos or PDFs, so use a vision-capable
          model.
        </p>
      </div>
      {showCustom ? (
        <TextField
          label="Custom model id"
          value={known && custom?.text !== model ? "" : model}
          placeholder={meta.defaultModel}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => {
            const text = e.target.value;
            setCustom({ from: custom?.from ?? model, text });
            updateProviderConfig(id, { model: text });
          }}
          hint="Any vision-capable model id your provider offers."
          error={model.trim() ? null : "Model name is required"}
        />
      ) : null}
    </div>
  );
}
