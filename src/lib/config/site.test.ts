import { describe, expect, it } from "vitest";

import { PRODUCTION_URL, REPO_URL, resolveSiteUrl } from "./site";

describe("resolveSiteUrl", () => {
  it("defaults to the production domain", () => {
    expect(PRODUCTION_URL).toBe("https://lablens.org");
    expect(resolveSiteUrl(undefined, "production")).toBe("https://lablens.org");
    expect(resolveSiteUrl("  ", "development")).toBe("https://lablens.org");
  });

  it("honours an override and trims trailing slashes", () => {
    expect(resolveSiteUrl("https://preview.example.com/", "production")).toBe(
      "https://preview.example.com",
    );
  });

  it("never points a production build at localhost", () => {
    expect(resolveSiteUrl("http://localhost:3000", "production")).toBe(PRODUCTION_URL);
    expect(resolveSiteUrl("http://127.0.0.1:4173/", "production")).toBe(PRODUCTION_URL);
    expect(resolveSiteUrl("http://localhost:3000", "development")).toBe("http://localhost:3000");
  });

  it("points at the real repository", () => {
    expect(REPO_URL).toBe("https://github.com/drmedhealth/lablens");
  });
});
