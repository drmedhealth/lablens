"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { EMPTY_PROFILE, type Sex } from "@/lib/domain/settings";
import { useSettingsStore } from "@/stores/settingsStore";

/** Optional sex and age, used for typical ranges and (as an age band) AI explanations. */
export function ProfileSection() {
  const profile = useSettingsStore((s) => s.profile);
  const setProfile = useSettingsStore((s) => s.setProfile);
  const [ageDraft, setAgeDraft] = useState(profile.ageYears?.toString() ?? "");

  const age = ageDraft.trim() ? Number(ageDraft) : null;
  const ageError =
    age != null && (!Number.isInteger(age) || age < 18 || age > 120)
      ? "Enter a whole number from 18 to 120, or leave blank"
      : null;

  return (
    <section aria-labelledby="profile-settings" className="space-y-3">
      <h3 id="profile-settings" className="text-sm font-semibold text-fg">
        Optional profile
      </h3>
      <p className="text-xs text-fg-muted">
        When a lab prints no reference range, LabLens can show a typical adult range, clearly
        labelled &ldquo;typical range, not from your lab&rdquo;. Your sex and an age band (for
        example 40-49, never your exact age) are also shared with your AI provider to tailor
        explanations. Leave blank to share nothing.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="profile-sex" className="block text-sm font-medium text-fg">
            Sex
          </label>
          <select
            id="profile-sex"
            value={profile.sex ?? ""}
            onChange={(e) =>
              setProfile({ ...profile, sex: (e.target.value || null) as Sex | null })
            }
            className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-fg"
          >
            <option value="">Not set</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
        </div>
        <TextField
          label="Age (years)"
          inputMode="numeric"
          value={ageDraft}
          onChange={(e) => {
            const text = e.target.value;
            setAgeDraft(text);
            const next = text.trim() ? Number(text) : null;
            if (next == null || (Number.isInteger(next) && next >= 18 && next <= 120)) {
              setProfile({ ...profile, ageYears: next });
            }
          }}
          error={ageError}
        />
      </div>
      {profile.sex || profile.ageYears != null ? (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setAgeDraft("");
            setProfile(EMPTY_PROFILE);
          }}
        >
          Clear profile
        </Button>
      ) : null}
    </section>
  );
}
