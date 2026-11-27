import { expect, test } from "@playwright/test";

test.describe("LabLens smoke", () => {
  test("home page loads with the disclaimer", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Understand your blood test",
    );
    await expect(
      page.getByRole("complementary", { name: "Medical disclaimer" }).first(),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("demo mode renders the sample report, explanations and trends", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Explore the demo" }).click();

    const table = page.getByRole("table", { name: /Lab results for 2026-10-14/ });
    await expect(table).toBeVisible();
    await expect(table.getByRole("rowheader", { name: /^ALT/ })).toBeVisible();

    await page.getByRole("tab", { name: /Explanations/ }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "LDL cholesterol" })).toBeVisible();

    await page.getByRole("tab", { name: /Trends/ }).click();
    await expect(page.getByRole("navigation", { name: "Markers with history" })).toBeVisible();

    await page.getByRole("tab", { name: /Doctor/ }).click();
    await expect(page.getByRole("heading", { name: "Questions to ask your doctor" })).toBeVisible();
  });

  test("settings drawer opens with Anthropic as the default provider", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^Settings/ }).click();

    const dialog = page.getByRole("dialog", { name: "Settings" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("radio", { name: /Anthropic/ })).toBeChecked();
    await expect(dialog.getByRole("combobox", { name: "Model" })).toHaveValue("claude-opus-5-5");

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("theme toggle switches between light and dark", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("radio", { name: "Dark theme" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.getByRole("radio", { name: "Light theme" }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  });

  test("command palette opens with the keyboard", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Control+k");
    await expect(page.getByPlaceholder("Type a command or search…")).toBeVisible();
  });
});
