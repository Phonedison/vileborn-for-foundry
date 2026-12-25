import { validAbilityFrequency } from "./abilities/validation.ts";
import type { BackgroundItem } from "./backgrounds.ts";
import type { CharacterState } from "./character.ts";
import type { DarkThreshold } from "./dice/engine.ts";
import { validGiftFrequency } from "./gifts/validation.ts";
import { learnedGiftIds } from "./progression.ts";

export const MAX_HERITAGE_MARKS = 3;
export interface PowerState {
  heritageMarks: number;
  markedGifts: string[];
  usedAbilities: string[];
}
export const defaultPowerState = (): PowerState => ({ heritageMarks: 0, markedGifts: [], usedAbilities: [] });
export const validHeritageMarks = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= MAX_HERITAGE_MARKS;
export const validPowerIds = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.every((id) => typeof id === "string" && id.trim() === id && id.length > 0) &&
  new Set(value).size === value.length;

export const validatePowerState = (state: PowerState): void => {
  if (
    !state ||
    !validHeritageMarks(state.heritageMarks) ||
    !validPowerIds(state.markedGifts) ||
    !validPowerIds(state.usedAbilities)
  )
    throw new Error("VILEBORN.Power.InvalidState");
};

export const heritageThreshold = (marks: number): DarkThreshold => {
  if (!validHeritageMarks(marks) || marks === 0) throw new Error("VILEBORN.Power.InvalidState");
  return marks === 1 ? 9 : marks === 2 ? 6 : 3;
};

export const impulseDifficulty = (powers: PowerState): number => {
  validatePowerState(powers);
  return powers.heritageMarks + powers.markedGifts.length;
};

export const hasHeritage = (state: CharacterState): boolean =>
  !!state.backgrounds.heritage.itemId && !!state.backgrounds.heritage.impulse.trim();

const requireActive = (state: CharacterState): void => {
  if (state.outOfPlay) throw new Error("VILEBORN.State.OutOfPlay");
};

const requireHeritage = (state: CharacterState): void => {
  if (!hasHeritage(state)) throw new Error("VILEBORN.Power.NoHeritage");
};

export const planHeritageExploration = (state: CharacterState) => {
  requireActive(state);
  requireHeritage(state);
  validatePowerState(state.powers);

  if (state.powers.heritageMarks >= MAX_HERITAGE_MARKS) throw new Error("VILEBORN.Power.HeritageFull");

  const powers: PowerState = { ...state.powers, heritageMarks: state.powers.heritageMarks + 1 };

  return { powers, threshold: heritageThreshold(powers.heritageMarks) };
};

export type PowerKind = "ability" | "gift";

export interface PowerInfo {
  id: string;
  type: PowerKind;
  name: string;
  description: string;
  requirements: string;
  activation: string;
  sideEffect: string;
  frequency: string;
  frequencyDetails: string;
  marked: boolean;
  available: boolean;
}

export const learnedPowers = (state: CharacterState, items: readonly BackgroundItem[]): PowerInfo[] => {
  validatePowerState(state.powers);
  const learned: PowerInfo[] = [];
  const ids = [
    { id: state.backgrounds.origin.itemId ? state.backgrounds.origin.powerId : "", type: "ability" as const },
    ...learnedGiftIds(state).map((id) => ({ id, type: "gift" as const })),
  ];
  for (const { id, type } of ids) {
    const item = id ? items.find((entry) => entry.id === id && entry.type === type) : undefined;

    if (!item?.id) continue;

    const system = item.system as Record<string, unknown>;
    const text = (value: unknown): string => (typeof value === "string" ? value : "");

    const frequency =
      system.frequency && typeof system.frequency === "object" ? (system.frequency as Record<string, unknown>) : {};
    const mode = text(frequency.mode);

    const valid = type === "gift" ? validGiftFrequency(mode) : validAbilityFrequency(mode);
    const marked = (type === "gift" ? state.powers.markedGifts : state.powers.usedAbilities).includes(item.id);

    learned.push({
      id: item.id,
      type,
      name: item.name,
      description: text(system.description),
      requirements: text(system.requirements),
      activation: text(system.activation),
      sideEffect: type === "gift" ? text(system.sideEffect) : "",
      frequency: mode,
      frequencyDetails: text(frequency.details),
      marked,
      available: !state.outOfPlay && valid && !marked && (type !== "gift" || hasHeritage(state)),
    });
  }
  return learned;
};

export const planPowerUse = (state: CharacterState, items: readonly BackgroundItem[], id: string) => {
  requireActive(state);
  const power = learnedPowers(state, items).find((item) => item.id === id);
  if (!power) throw new Error("VILEBORN.Power.NotLearned");
  if (!power.available) throw new Error("VILEBORN.Power.Unavailable");

  const powers: PowerState =
    power.type === "gift"
      ? { ...state.powers, markedGifts: [...state.powers.markedGifts, power.id] }
      : power.frequency === "once-per-session"
        ? { ...state.powers, usedAbilities: [...state.powers.usedAbilities, power.id] }
        : state.powers;

  return { power, powers };
};

export const planYieldImpulse = (state: CharacterState): PowerState => {
  requireActive(state);
  requireHeritage(state);
  validatePowerState(state.powers);
  return { ...state.powers, heritageMarks: 0, markedGifts: [] };
};

export const planSessionReset = (state: CharacterState, isGM: boolean): PowerState => {
  if (!isGM) throw new Error("VILEBORN.Error.Permission");
  validatePowerState(state.powers);
  return { ...state.powers, usedAbilities: [] };
};

export const validateImpulseResistance = (state: CharacterState): number => {
  requireActive(state);
  requireHeritage(state);
  return impulseDifficulty(state.powers);
};
