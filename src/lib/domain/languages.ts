import { z } from "zod";

/** Languages AI explanations can be written in. Offline explanations are English only. */
export const EXPLANATION_LANGUAGES = {
  en: "English",
  es: "Español (Spanish)",
  hi: "हिन्दी (Hindi)",
  fr: "Français (French)",
  de: "Deutsch (German)",
  pt: "Português (Portuguese)",
  ar: "العربية (Arabic)",
  zh: "中文 (Chinese, Simplified)",
} as const;
export type LanguageCode = keyof typeof EXPLANATION_LANGUAGES;
export const LANGUAGE_CODES = Object.keys(EXPLANATION_LANGUAGES) as [
  LanguageCode,
  ...LanguageCode[],
];
export const LanguageCodeSchema = z.enum(LANGUAGE_CODES);

/** English name of each language, used in prompts. */
export const LANGUAGE_PROMPT_NAMES: Readonly<Record<LanguageCode, string>> = {
  en: "English",
  es: "Spanish",
  hi: "Hindi",
  fr: "French",
  de: "German",
  pt: "Portuguese (Brazilian)",
  ar: "Arabic",
  zh: "Simplified Chinese",
};
