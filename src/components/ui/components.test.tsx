import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { ResultsTable } from "@/features/report/components/ResultsTable";
import { buildDemoReports } from "@/lib/domain/demo";
import { useUiStore } from "@/stores/uiStore";

import { SegmentedControl } from "./SegmentedControl";
import { StatusBadge } from "./StatusBadge";

describe("StatusBadge", () => {
  it("conveys status with text, not colour alone", () => {
    render(<StatusBadge status="high" severity="moderate" />);
    expect(screen.getByText("High")).toBeInTheDocument();
    expect(screen.getByText(/moderate/)).toBeInTheDocument();
  });
});

function ThemePicker() {
  const [value, setValue] = useState<"a" | "b" | "c">("a");
  return (
    <SegmentedControl
      label="Pick"
      value={value}
      onChange={setValue}
      options={[
        { value: "a", label: "A" },
        { value: "b", label: "B" },
        { value: "c", label: "C" },
      ]}
    />
  );
}

describe("SegmentedControl", () => {
  it("is a radio group with roving focus and arrow-key selection", async () => {
    const user = userEvent.setup();
    render(<ThemePicker />);
    const group = screen.getByRole("radiogroup", { name: "Pick" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1]);

    radios[0]!.focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "B" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "B" })).toHaveFocus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("radio", { name: "C" })).toHaveAttribute("aria-checked", "true");
  });
});

describe("ResultsTable", () => {
  const report = buildDemoReports()[0]!;

  it("renders every marker with an accessible caption", () => {
    render(<ResultsTable report={report} />);
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(report.markers.length + 1);
    expect(table).toHaveAccessibleName(/Lab results for 2026-10-14/);
  });

  it("filters to out-of-range markers and by search", async () => {
    const user = userEvent.setup();
    render(<ResultsTable report={report} />);
    await user.click(screen.getByRole("radio", { name: /Out of range/ }));
    const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    expect(rows.every((row) => !within(row).queryByText("Normal"))).toBe(true);

    await user.type(screen.getByRole("searchbox", { name: "Search markers" }), "ALT");
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(2);
  });

  it("respects the organ filter from the 3D body and can clear it", async () => {
    const user = userEvent.setup();
    useUiStore.setState({ organFilter: "kidneys" });
    render(<ResultsTable report={report} />);
    const kidneyMarkers = report.markers.filter((m) => m.organ === "kidneys").length;
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(kidneyMarkers + 1);
    await user.click(screen.getByRole("button", { name: /Clear Kidneys filter/ }));
    expect(useUiStore.getState().organFilter).toBeNull();
  });
});

describe("overflowSides", () => {
  it("reports which sides of a scroller hide content", async () => {
    const { overflowSides } = await import("./Tabs");
    expect(overflowSides({ scrollLeft: 0, scrollWidth: 300, clientWidth: 300 })).toEqual({
      left: false,
      right: false,
    });
    expect(overflowSides({ scrollLeft: 0, scrollWidth: 600, clientWidth: 300 })).toEqual({
      left: false,
      right: true,
    });
    expect(overflowSides({ scrollLeft: 150, scrollWidth: 600, clientWidth: 300 })).toEqual({
      left: true,
      right: true,
    });
    expect(overflowSides({ scrollLeft: 300, scrollWidth: 600, clientWidth: 300 })).toEqual({
      left: true,
      right: false,
    });
  });
});
