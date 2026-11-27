import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { PROVIDER_META } from "@/lib/ai/registry";
import { useSettingsStore } from "@/stores/settingsStore";

import { CUSTOM_MODEL, ModelPicker } from "./ModelPicker";

const model = () => useSettingsStore.getState().providers.anthropic.model;
const select = () => screen.getByRole("combobox", { name: "Model" }) as HTMLSelectElement;

beforeEach(() => {
  useSettingsStore.getState().resetProviderConfig("anthropic");
});

describe("ModelPicker", () => {
  it("lists every known model plus a custom option, whatever is selected", () => {
    render(<ModelPicker id="anthropic" />);
    const values = Array.from(select().options).map((o) => o.value);
    expect(values).toEqual([
      ...PROVIDER_META.anthropic.modelOptions.map((o) => o.id),
      CUSTOM_MODEL,
    ]);
    expect(select().value).toBe(PROVIDER_META.anthropic.defaultModel);
    expect(
      screen.getByRole("option", { name: "claude-sonnet-5-5 (faster, lower cost)" }),
    ).toBeTruthy();
    expect(screen.queryByLabelText("Custom model id")).toBeNull();
  });

  it("switches to another listed model", () => {
    render(<ModelPicker id="anthropic" />);
    fireEvent.change(select(), { target: { value: "claude-sonnet-5-5" } });
    expect(model()).toBe("claude-sonnet-5-5");
    expect(select().value).toBe("claude-sonnet-5-5");
  });

  it("accepts a custom model id", () => {
    render(<ModelPicker id="anthropic" />);
    fireEvent.change(select(), { target: { value: CUSTOM_MODEL } });
    fireEvent.change(screen.getByLabelText("Custom model id"), {
      target: { value: "claude-opus-5" },
    });
    expect(model()).toBe("claude-opus-5");
    expect(select().value).toBe(CUSTOM_MODEL);
  });

  it("keeps the custom field open while the typed id passes through a listed id", () => {
    render(<ModelPicker id="anthropic" />);
    fireEvent.change(select(), { target: { value: CUSTOM_MODEL } });
    for (const text of ["claude-sonnet-5-5", "claude-sonnet-5-5-ft"]) {
      fireEvent.change(screen.getByLabelText("Custom model id"), { target: { value: text } });
      expect(select().value).toBe(CUSTOM_MODEL);
      expect((screen.getByLabelText("Custom model id") as HTMLInputElement).value).toBe(text);
    }
    expect(model()).toBe("claude-sonnet-5-5-ft");
  });

  it("shows a stored unknown model as custom and collapses after Defaults", () => {
    useSettingsStore.getState().updateProviderConfig("anthropic", { model: "my-fine-tune" });
    render(<ModelPicker id="anthropic" />);
    expect(select().value).toBe(CUSTOM_MODEL);
    expect((screen.getByLabelText("Custom model id") as HTMLInputElement).value).toBe(
      "my-fine-tune",
    );
    act(() => useSettingsStore.getState().resetProviderConfig("anthropic"));
    expect(select().value).toBe(PROVIDER_META.anthropic.defaultModel);
    expect(screen.queryByLabelText("Custom model id")).toBeNull();
  });

  it("offers every provider's default model in its list", () => {
    for (const meta of Object.values(PROVIDER_META)) {
      expect(meta.modelOptions.map((o) => o.id)).toContain(meta.defaultModel);
    }
  });
});
