import { describe, expect, it } from "vitest";

import { cacheName, precacheList, staleCaches, strategyFor } from "./policy";

const ORIGIN = "https://lablens.org";
const get = (url: string, mode?: string) => ({ method: "GET", url, mode });

describe("service worker policy", () => {
  it("never handles provider API requests or other origins", () => {
    for (const url of [
      "https://api.anthropic.com/v1/messages",
      "https://api.openai.com/v1/chat/completions",
      "https://generativelanguage.googleapis.com/v1beta/models/x:generateContent",
      "https://openrouter.ai/api/v1/chat/completions",
      "http://localhost:11434/api/chat",
    ]) {
      expect(strategyFor(get(url), ORIGIN)).toBe("bypass");
      expect(strategyFor({ method: "POST", url }, ORIGIN)).toBe("bypass");
    }
  });

  it("bypasses non-GET and credentialed same-origin requests", () => {
    expect(strategyFor({ method: "POST", url: `${ORIGIN}/` }, ORIGIN)).toBe("bypass");
    expect(
      strategyFor(
        {
          method: "GET",
          url: `${ORIGIN}/_next/static/a.js`,
          headers: new Headers({ Authorization: "x" }),
        },
        ORIGIN,
      ),
    ).toBe("bypass");
  });

  it("serves pages network-first and static assets cache-first", () => {
    expect(strategyFor(get(`${ORIGIN}/privacy`, "navigate"), ORIGIN)).toBe("network-first-page");
    expect(strategyFor(get(`${ORIGIN}/_next/static/chunks/a.js`), ORIGIN)).toBe("cache-first");
    expect(strategyFor(get(`${ORIGIN}/pdf.worker.min.mjs`), ORIGIN)).toBe("cache-first");
    expect(strategyFor(get(`${ORIGIN}/sitemap.xml`), ORIGIN)).toBe("bypass");
  });

  it("versions caches and removes stale ones", () => {
    expect(cacheName("v2")).toBe("lablens-shell-v2");
    expect(staleCaches(["lablens-shell-v1", "lablens-shell-v2", "other"], "v2")).toEqual([
      "lablens-shell-v1",
    ]);
  });

  it("precaches the shell: pages at clean URLs and static assets only", () => {
    expect(
      precacheList([
        "index.html",
        "privacy.html",
        "404.html",
        "_not-found.html",
        "index.txt",
        "_next/static/chunks/a.js",
        "_next/static/chunks/a.js.map",
        "favicon.ico",
        "sitemap.xml",
        "sw.js",
      ]),
    ).toEqual(["/", "/_next/static/chunks/a.js", "/favicon.ico", "/privacy"]);
  });
});
