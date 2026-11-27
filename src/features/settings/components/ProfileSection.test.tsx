import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { contextRules } from "@/features/analysis/lib/prompts";
import { EMPTY_PROFILE } from "@/lib/domain/settings";
import { useSettingsStore } from "@/stores/settingsStore";

import { ProfileSection } from "./ProfileSection";

beforeEach(() => {
  useSettingsStore.setState({ profile: EMPTY_PROFILE, measurementSystem: null });
});

describe("ProfileSection body measurements", () => {
  it("stores imperial entries exactly in metric and shows them in either system", async () => {
    const user = userEvent.setup();
    useSettingsStore.setState({ measurementSystem: "imperial" });
    render(<ProfileSection />);

    await user.type(screen.getByRole("textbox", { name: "Weight (lb)" }), "150");
    await user.type(screen.getByRole("textbox", { name: "Height, feet" }), "5");
    await user.type(screen.getByRole("textbox", { name: "Height, inches" }), "10");

    const { profile } = useSettingsStore.getState();
    expect(profile.weightKg).toBeCloseTo(150 * 0.45359237, 10);
    expect(profile.heightCm).toBeCloseTo(177.8, 10);

    await user.click(screen.getByRole("radio", { name: /Metric/ }));
    expect(useSettingsStore.getState().measurementSystem).toBe("metric");
    expect(screen.getByRole("textbox", { name: "Weight (kg)" })).toHaveValue("68");
    expect(screen.getByRole("textbox", { name: "Height (cm)" })).toHaveValue("178");
  });

  it("rejects implausible values without saving them", async () => {
    const user = userEvent.setup();
    useSettingsStore.setState({ measurementSystem: "metric" });
    render(<ProfileSection />);
    await user.type(screen.getByRole("textbox", { name: "Weight (kg)" }), "5");
    expect(screen.getByText(/Enter 25-350 kg/)).toBeInTheDocument();
    expect(useSettingsStore.getState().profile.weightKg).toBeNull();
  });

  it("never sends height or weight to the AI provider", () => {
    // The full stored profile is what the store passes in.
    const profile = { sex: "male" as const, ageYears: 52, heightCm: 180, weightKg: 82 };
    const rules = contextRules({ profile });
    expect(rules).toMatch(/sex: male, age band: 50-59/);
    expect(rules).not.toMatch(/180|82|height|weight/i);
  });
});
