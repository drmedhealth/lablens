"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import {
  HEIGHT_CM_RANGE,
  WEIGHT_KG_RANGE,
  cmToFeetInches,
  feetInchesToCm,
  kgToLb,
  lbToKg,
  type MeasurementSystem,
} from "@/lib/domain/measurements";
import { EMPTY_PROFILE, type Profile, type Sex } from "@/lib/domain/settings";
import { selectMeasurementSystem, useSettingsStore } from "@/stores/settingsStore";

const round = (value: number, decimals: number) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

/** Text drafts for the measurement fields, in the units the user sees. */
interface Drafts {
  age: string;
  heightCm: string;
  heightFt: string;
  heightIn: string;
  weight: string;
}

function draftsFor(profile: Profile, system: MeasurementSystem): Drafts {
  const feetInches = profile.heightCm != null ? cmToFeetInches(profile.heightCm) : null;
  return {
    age: profile.ageYears?.toString() ?? "",
    heightCm: profile.heightCm != null ? String(round(profile.heightCm, 0)) : "",
    heightFt: feetInches ? String(feetInches.feet) : "",
    heightIn: feetInches ? String(feetInches.inches) : "",
    weight:
      profile.weightKg == null
        ? ""
        : String(round(system === "metric" ? profile.weightKg : kgToLb(profile.weightKg), 1)),
  };
}

const num = (text: string): number | null => {
  if (!text.trim()) return null;
  const value = Number(text.replace(",", "."));
  return Number.isFinite(value) ? value : Number.NaN;
};

/**
 * Optional profile. Sex and age give typical ranges (and an age band for AI
 * explanations). Height and weight are stored in metric, shown in imperial or
 * metric, and never leave the device.
 */
export function ProfileSection() {
  const profile = useSettingsStore((s) => s.profile);
  const setProfile = useSettingsStore((s) => s.setProfile);
  const system = useSettingsStore(selectMeasurementSystem);
  const setSystem = useSettingsStore((s) => s.setMeasurementSystem);
  const [drafts, setDrafts] = useState<Drafts>(() => draftsFor(profile, system));

  const age = num(drafts.age);
  const ageError =
    age != null && (!Number.isInteger(age) || age < 18 || age > 120)
      ? "Enter a whole number from 18 to 120, or leave blank"
      : null;

  const heightCm =
    system === "metric"
      ? num(drafts.heightCm)
      : drafts.heightFt.trim() || drafts.heightIn.trim()
        ? feetInchesToCm(num(drafts.heightFt) ?? 0, num(drafts.heightIn) ?? 0)
        : null;
  const heightError =
    heightCm != null &&
    (Number.isNaN(heightCm) || heightCm < HEIGHT_CM_RANGE.min || heightCm > HEIGHT_CM_RANGE.max)
      ? system === "metric"
        ? `Enter ${HEIGHT_CM_RANGE.min}-${HEIGHT_CM_RANGE.max} cm, or leave blank`
        : "Enter a height between 3 ft 4 in and 8 ft 2 in, or leave blank"
      : null;

  const weightInput = num(drafts.weight);
  const weightKg =
    weightInput == null ? null : system === "metric" ? weightInput : lbToKg(weightInput);
  const weightError =
    weightKg != null &&
    (Number.isNaN(weightKg) || weightKg < WEIGHT_KG_RANGE.min || weightKg > WEIGHT_KG_RANGE.max)
      ? system === "metric"
        ? `Enter ${WEIGHT_KG_RANGE.min}-${WEIGHT_KG_RANGE.max} kg, or leave blank`
        : `Enter ${Math.round(kgToLb(WEIGHT_KG_RANGE.min))}-${Math.round(kgToLb(WEIGHT_KG_RANGE.max))} lb, or leave blank`
      : null;

  /** Updates a draft and saves the profile when every field is valid. */
  const update = (patch: Partial<Drafts>, next: Partial<Profile>) => {
    setDrafts((d) => ({ ...d, ...patch }));
    setProfile({ ...profile, ...next });
  };

  const switchSystem = (value: MeasurementSystem) => {
    setSystem(value);
    setDrafts(draftsFor(profile, value));
  };

  return (
    <section aria-labelledby="profile-settings" className="space-y-3">
      <h3 id="profile-settings" className="text-sm font-semibold text-fg">
        Optional profile
      </h3>
      <p className="text-xs text-fg-muted">
        When a lab prints no reference range, LabLens can show a typical adult range, clearly
        labelled &ldquo;typical range, not from your lab&rdquo;. Your sex and an age band (for
        example 40-49, never your exact age) are also shared with your AI provider to tailor
        explanations. Height and weight stay on this device. Leave blank to share nothing.
      </p>
      <SegmentedControl<MeasurementSystem>
        label="Body measurement units"
        value={system}
        onChange={switchSystem}
        size="sm"
        options={[
          { value: "imperial", label: "Imperial (lb, ft/in, °F)" },
          { value: "metric", label: "Metric (kg, cm, °C)" },
        ]}
      />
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
          value={drafts.age}
          onChange={(e) => {
            const text = e.target.value;
            const next = num(text);
            const valid = next == null || (Number.isInteger(next) && next >= 18 && next <= 120);
            if (valid) update({ age: text }, { ageYears: next });
            else setDrafts((d) => ({ ...d, age: text }));
          }}
          error={ageError}
        />
        {system === "metric" ? (
          <TextField
            label="Height (cm)"
            inputMode="decimal"
            value={drafts.heightCm}
            onChange={(e) => {
              const text = e.target.value;
              const cm = num(text);
              const valid =
                cm == null ||
                (!Number.isNaN(cm) && cm >= HEIGHT_CM_RANGE.min && cm <= HEIGHT_CM_RANGE.max);
              if (valid) update({ heightCm: text }, { heightCm: cm });
              else setDrafts((d) => ({ ...d, heightCm: text }));
            }}
            error={heightError}
          />
        ) : (
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium text-fg">Height</legend>
            <div className="flex gap-2">
              {(["heightFt", "heightIn"] as const).map((field) => (
                <label key={field} className="flex flex-1 items-center gap-1 text-sm text-fg-muted">
                  <input
                    inputMode="numeric"
                    aria-label={field === "heightFt" ? "Height, feet" : "Height, inches"}
                    value={drafts[field]}
                    onChange={(e) => {
                      const nextDrafts = { ...drafts, [field]: e.target.value };
                      const blank = !nextDrafts.heightFt.trim() && !nextDrafts.heightIn.trim();
                      const cm = blank
                        ? null
                        : feetInchesToCm(
                            num(nextDrafts.heightFt) ?? 0,
                            num(nextDrafts.heightIn) ?? 0,
                          );
                      const valid =
                        cm == null ||
                        (!Number.isNaN(cm) &&
                          cm >= HEIGHT_CM_RANGE.min &&
                          cm <= HEIGHT_CM_RANGE.max);
                      if (valid) update({ [field]: e.target.value }, { heightCm: cm });
                      else setDrafts(nextDrafts);
                    }}
                    className="h-10 w-full min-w-0 rounded-xl border border-border bg-surface px-3 text-sm text-fg"
                  />
                  {field === "heightFt" ? "ft" : "in"}
                </label>
              ))}
            </div>
            {heightError ? <p className="text-xs font-medium text-severe">{heightError}</p> : null}
          </fieldset>
        )}
        <TextField
          label={system === "metric" ? "Weight (kg)" : "Weight (lb)"}
          inputMode="decimal"
          value={drafts.weight}
          onChange={(e) => {
            const text = e.target.value;
            const value = num(text);
            const kg = value == null ? null : system === "metric" ? value : lbToKg(value);
            const valid =
              kg == null ||
              (!Number.isNaN(kg) && kg >= WEIGHT_KG_RANGE.min && kg <= WEIGHT_KG_RANGE.max);
            if (valid) update({ weight: text }, { weightKg: kg });
            else setDrafts((d) => ({ ...d, weight: text }));
          }}
          error={weightError}
        />
      </div>
      {profile.sex ||
      profile.ageYears != null ||
      profile.heightCm != null ||
      profile.weightKg != null ? (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setDrafts(draftsFor(EMPTY_PROFILE, system));
            setProfile(EMPTY_PROFILE);
          }}
        >
          Clear profile
        </Button>
      ) : null}
    </section>
  );
}
