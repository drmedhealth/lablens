export const SITE = {
  name: "LabLens",
  title: "LabLens: understand your blood test in plain language",
  description:
    "Open-source, privacy-first AI lab report interpreter. Upload a blood test PDF or photo, get every marker explained, track trends and prepare questions for your doctor. Bring your own key.",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
} as const;
