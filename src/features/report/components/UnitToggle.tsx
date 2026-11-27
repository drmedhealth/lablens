"use client";

import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { UnitSystem } from "@/lib/domain/settings";
import { useSettingsStore } from "@/stores/settingsStore";

const OPTIONS: { value: UnitSystem; label: string }[] = [
  { value: "reported", label: "As reported" },
  { value: "si", label: "SI" },
  { value: "conventional", label: "Conventional" },
];

/** Switches between printed units and SI or conventional (US) units. */
export function UnitToggle() {
  const unitSystem = useSettingsStore((s) => s.unitSystem);
  const setUnitSystem = useSettingsStore((s) => s.setUnitSystem);
  return (
    <SegmentedControl<UnitSystem>
      label="Display units"
      value={unitSystem}
      onChange={setUnitSystem}
      options={OPTIONS}
      size="sm"
    />
  );
}
