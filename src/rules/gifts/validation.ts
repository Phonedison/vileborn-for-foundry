import { ABILITY_AUTOMATION, validAbilityAutomation } from "../abilities/validation.ts";
import { validContentSlug } from "../origins/validation.ts";

export const GIFT_AUTOMATION = ABILITY_AUTOMATION;
export const GIFT_FREQUENCY = ["until-unmarked"] as const;

export const validOptionalGiftSlug = (value: unknown): boolean => value === "" || validContentSlug(value);
export const validGiftAutomation = validAbilityAutomation;
export const validGiftFrequency = (value: unknown): boolean => GIFT_FREQUENCY.some((mode) => mode === value);
