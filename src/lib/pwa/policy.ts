/**
 * Service worker caching policy. Pure functions so they can be unit-tested;
 * scripts/build-sw.mjs transpiles this file and inlines it into out/sw.js.
 *
 * Rules:
 * - Only same-origin GET requests are ever handled. Provider APIs (Anthropic,
 *   OpenAI, Gemini, OpenRouter) and a local Ollama are other origins, so their
 *   requests and responses are never touched or cached.
 * - Page navigations: network first, falling back to the cached page, then the
 *   cached home page (offline app shell).
 * - Versioned static assets (/_next/static, icons, the pdf.js worker): cache first.
 * - Anything else same-origin: network only.
 */
export type CacheStrategy = "network-first-page" | "cache-first" | "bypass";

export const CACHE_PREFIX = "lablens-shell-";

export function cacheName(version: string): string {
  return `${CACHE_PREFIX}${version}`;
}

export function strategyFor(
  request: { method: string; url: string; mode?: string; headers?: { has(name: string): boolean } },
  scopeOrigin: string,
): CacheStrategy {
  if (request.method !== "GET") return "bypass";
  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return "bypass";
  }
  if (url.origin !== scopeOrigin) return "bypass";
  if (request.headers?.has("authorization")) return "bypass";
  if (request.mode === "navigate") return "network-first-page";
  const path = url.pathname;
  if (
    path.startsWith("/_next/static/") ||
    path === "/pdf.worker.min.mjs" ||
    path === "/favicon.ico" ||
    path === "/icon.svg" ||
    path === "/apple-icon" ||
    path === "/manifest.webmanifest" ||
    /^\/icon-\d+\.png$/.test(path)
  ) {
    return "cache-first";
  }
  return "bypass";
}

/** Old app-shell caches to delete when a new version activates. */
export function staleCaches(names: readonly string[], version: string): string[] {
  const current = cacheName(version);
  return names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== current);
}

/** Files from the static export that make up the offline app shell. */
export function precacheList(files: readonly string[]): string[] {
  const urls = new Set<string>(["/"]);
  for (const file of files) {
    const path = `/${file.replace(/\\/g, "/").replace(/^\/+/, "")}`;
    if (path.endsWith(".map") || path.endsWith(".txt") || path === "/sw.js") continue;
    if (path === "/index.html") continue;
    if (path.endsWith(".html")) {
      // Pages are served at clean URLs (privacy.html -> /privacy).
      if (path !== "/404.html" && !path.startsWith("/_not-found")) {
        urls.add(path.replace(/\.html$/, ""));
      }
      continue;
    }
    if (strategyFor({ method: "GET", url: `https://x${path}` }, "https://x") === "cache-first") {
      urls.add(path);
    }
  }
  return [...urls].sort();
}
