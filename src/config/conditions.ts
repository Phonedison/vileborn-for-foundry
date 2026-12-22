import type { Approach } from "./approaches.ts";

export const CONDITIONS = [
  "anxiety",
  "exhaustion",
  "shame",
  "fear",
  "confusion",
  "anger",
] as const;

export type ConditionId = (typeof CONDITIONS)[number];
export type Conditions = Record<ConditionId, boolean>;
export type TraitKind = "personality" | "training";
export type RestrictedFeature = TraitKind | "motivations" | "bonds";

type ConditionDefinition = {
  label: string;
  effect: string;
  penalty?: readonly Approach[];
  blocks?: RestrictedFeature;
};

export const CONDITION_DEFINITIONS: Record<ConditionId, ConditionDefinition> = {
  anxiety: {
    label: "VILEBORN.Condition.Anxiety",
    effect: "VILEBORN.Effect.Anxiety",
    penalty: ["reason", "precision", "subterfuge"],
  },
  exhaustion: {
    label: "VILEBORN.Condition.Exhaustion",
    effect: "VILEBORN.Effect.Exhaustion",
    penalty: ["strength", "will", "influence"],
  },
  shame: {
    label: "VILEBORN.Condition.Shame",
    effect: "VILEBORN.Effect.Shame",
    blocks: "personality",
  },
  fear: {
    label: "VILEBORN.Condition.Fear",
    effect: "VILEBORN.Effect.Fear",
    blocks: "training",
  },
  confusion: {
    label: "VILEBORN.Condition.Confusion",
    effect: "VILEBORN.Effect.Confusion",
    blocks: "motivations",
  },
  anger: {
    label: "VILEBORN.Condition.Anger",
    effect: "VILEBORN.Effect.Anger",
    blocks: "bonds",
  },
};

export const isCondition = (value: unknown): value is ConditionId => {
  return CONDITIONS.some((id) => id === value);
};

export const isTraitKind = (value: unknown): value is TraitKind => {
  return value === "personality" || value === "training";
};

export const defaultConditions = (): Conditions => {
  return {
    anxiety: false,
    exhaustion: false,
    shame: false,
    fear: false,
    confusion: false,
    anger: false,
  };
};
