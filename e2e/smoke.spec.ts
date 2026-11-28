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

test.describe("content pages", () => {
  test("privacy page describes the data flow", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1, name: "Privacy" })).toBeVisible();
    await expect(page.getByText(/no analytics, trackers or cookies/i)).toBeVisible();
    await expect(page.getByRole("contentinfo").getByText("Dr. Nilesh Panchal")).toBeVisible();
  });

  test("terms page includes the accessibility statement", async ({ page }) => {
    await page.goto("/terms");
    await expect(page.getByRole("heading", { level: 1, name: "Terms of use" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Accessibility statement" })).toBeVisible();
  });

  test("support page shows donation options and exact addresses", async ({ page }) => {
    await page.goto("/support");
    await expect(page.getByRole("heading", { level: 1, name: "Support LabLens" })).toBeVisible();
    await expect(page.getByRole("link", { name: /GitHub Sponsors/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Ko-fi/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Buy Me a Coffee/ })).toBeVisible();
    await expect(page.getByText("bc1q9zzd3725w54uxh6wuty4cw2ua0myk8m42hr86t")).toBeVisible();
    await expect(page.getByText("0xDaE66ac4dB7FF14EE7ceEEBaAa6d5a916fB30E0d")).toBeVisible();
    await expect(page.getByRole("img", { name: /QR code for the Bitcoin/ })).toBeVisible();
    await expect(page.getByText(/Forks may change them/)).toBeVisible();
  });

  test("unknown routes show the branded 404 with noindex", async ({ page }) => {
    const response = await page.goto("/does-not-exist");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    const robots = await page
      .locator('meta[name="robots"]')
      .evaluateAll((els) => els.map((el) => el.getAttribute("content") ?? ""));
    expect(robots.length).toBeGreaterThan(0);
    expect(robots.every((content) => content.includes("noindex"))).toBe(true);
  });

  test("metadata never points at localhost", async ({ page }) => {
    await page.goto("/");
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(canonical).toBe("https://lablens.org");
    const og = await page.locator('meta[property="og:url"]').getAttribute("content");
    expect(og).toMatch(/^https:\/\/lablens\.org/);
  });
});

test.describe("mobile (390px)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("menu, results-first demo and stacked result cards", async ({ page }) => {
    await page.goto("/");
    const menu = page.getByRole("button", { name: "Menu" });
    await expect(menu).toBeVisible();
    await menu.click();
    await expect(
      page.getByRole("navigation", { name: "Menu" }).getByRole("link", { name: "Support" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Explore the demo" }).click();
    const cards = page.getByRole("list", { name: /Lab results for 2026-10-14/ });
    await expect(cards).toBeVisible();
    await expect(page.getByRole("table", { name: /Lab results/ })).toBeHidden();

    // No horizontal page scroll at phone width.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test("the getting-started guide can be dismissed and stays dismissed", async ({ page }) => {
  await page.goto("/");
  const guide = page.getByTestId("getting-started");
  await expect(guide).toBeVisible();
  await page.getByRole("button", { name: "Dismiss the getting-started guide" }).click();
  await expect(guide).toBeHidden();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByTestId("getting-started")).toBeHidden();
});

test("registers the offline service worker with a per-build version", async ({ page, request }) => {
  await page.goto("/");
  const scope = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return registration.scope;
  });
  expect(scope).toMatch(/\/$/);
  const sw = await (await request.get("/sw.js")).text();
  expect(sw).toMatch(/const VERSION = "\d{4}-\d{2}-\d{2}-[0-9a-f]{12}"/);
  expect(sw).not.toContain("api.anthropic.com");
});

test.describe("narrow phone (320px)", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test("the app header fits without horizontal scroll", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
    await expect(page.getByRole("link", { name: "LabLens home" })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
