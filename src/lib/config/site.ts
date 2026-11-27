export const PRODUCTION_URL = "https://lablens.org";
export const REPO_URL = "https://github.com/drmedhealth/lablens";

const LOCAL_HOST = /^https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?(?:\/|$)/i;

/**
 * Public site URL for canonical links, OpenGraph, sitemap and robots.
 * Defaults to the production domain. `NEXT_PUBLIC_SITE_URL` overrides it, except
 * that a production build never points at localhost.
 */
export function resolveSiteUrl(envUrl: string | undefined, nodeEnv: string | undefined): string {
  const candidate = envUrl?.trim();
  if (!candidate) return PRODUCTION_URL;
  if (nodeEnv === "production" && LOCAL_HOST.test(candidate)) return PRODUCTION_URL;
  return candidate.replace(/\/+$/, "");
}

export const SITE = {
  name: "LabLens",
  title: "LabLens: understand your blood test in plain language",
  description:
    "Open-source, privacy-first AI lab report interpreter. Upload a blood test PDF or photo, get every marker explained, track trends and prepare questions for your doctor. Bring your own key.",
  url: resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL, process.env.NODE_ENV),
  repoUrl: REPO_URL,
  issuesUrl: `${REPO_URL}/issues`,
  newIssueUrl: `${REPO_URL}/issues/new/choose`,
  developer: "Dr. Nilesh Panchal",
} as const;
