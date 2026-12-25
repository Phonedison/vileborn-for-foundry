import { validContentSlug } from "../origins/validation.ts";

export const ABILITY_AUTOMATION = ["narrative", "assisted", "automatic"] as const;
export const ABILITY_FREQUENCY = ["unspecified", "once-per-session", "custom"] as const;

export const validOptionalAbilitySlug = (value: unknown): boolean => value === "" || validContentSlug(value);
export const validAbilityAutomation = (value: unknown): boolean => ABILITY_AUTOMATION.some((mode) => mode === value);
export const validAbilityFrequency = (value: unknown): boolean => ABILITY_FREQUENCY.some((mode) => mode === value);
