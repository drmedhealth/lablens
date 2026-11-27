import { z } from "zod";

import { ProviderConfigSchema, ProviderIdSchema, SceneQualitySchema } from "./schemas";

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

/** How values are displayed: as printed, or converted to SI or conventional units. */
export const UNIT_SYSTEMS = ["reported", "si", "conventional"] as const;
export const UnitSystemSchema = z.enum(UNIT_SYSTEMS);
export type UnitSystem = z.infer<typeof UnitSystemSchema>;

export const SEXES = ["female", "male"] as const;
export const SexSchema = z.enum(SEXES);
export type Sex = z.infer<typeof SexSchema>;

/** Optional profile used only to suggest typical adult ranges when a lab prints none. */
export const ProfileSchema = z.object({
  sex: SexSchema.nullable().default(null),
  ageYears: z.number().int().min(18).max(120).nullable().default(null),
});
export type Profile = z.infer<typeof ProfileSchema>;
export const EMPTY_PROFILE: Profile = { sex: null, ageYears: null };

/**
 * Non-secret settings: persisted in localStorage and included in backups.
 * API keys are never part of this. New fields have defaults so older saved
 * settings (and older backups) still parse.
 */
export const SettingsSnapshotSchema = z.object({
  activeProvider: ProviderIdSchema,
  providers: z.partialRecord(ProviderIdSchema, ProviderConfigSchema),
  redactPII: z.boolean(),
  sceneQuality: SceneQualitySchema,
  explanationLanguage: LanguageCodeSchema.default("en"),
  unitSystem: UnitSystemSchema.default("reported"),
  profile: ProfileSchema.default(EMPTY_PROFILE),
  guideDismissed: z.boolean().default(false),
});
export type SettingsSnapshot = z.infer<typeof SettingsSnapshotSchema>;
