import type { NextConfig } from "next";

/**
 * LabLens is a fully client-side app: it is exported as static HTML/JS into `out/`
 * and talks to LLM providers directly from the browser (BYOK).
 */
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
