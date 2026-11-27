import { z } from "zod";

import { LanguageCodeSchema } from "./languages";
import { HEIGHT_CM_RANGE, MeasurementSystemSchema, WEIGHT_KG_RANGE } from "./measurements";
import { ProviderConfigSchema, ProviderIdSchema, SceneQualitySchema } from "./schemas";

export {
  EXPLANATION_LANGUAGES,
  LANGUAGE_CODES,
  LANGUAGE_PROMPT_NAMES,
  LanguageCodeSchema,
  type LanguageCode,
} from "./languages";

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
  /** Optional, stored in metric; shown in the user's measurement system. Never sent to AI. */
  heightCm: z.number().min(HEIGHT_CM_RANGE.min).max(HEIGHT_CM_RANGE.max).nullable().default(null),
  weightKg: z.number().min(WEIGHT_KG_RANGE.min).max(WEIGHT_KG_RANGE.max).nullable().default(null),
});
export type Profile = z.infer<typeof ProfileSchema>;
export const EMPTY_PROFILE: Profile = { sex: null, ageYears: null, heightCm: null, weightKg: null };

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
  /** Imperial or metric for body measurements; null until the user chooses (locale default). */
  measurementSystem: MeasurementSystemSchema.nullable().default(null),
});
export type SettingsSnapshot = z.infer<typeof SettingsSnapshotSchema>;
