import type { Approach, ApproachDie, Approaches } from "../config/approaches.ts";
import { APPROACHES, defaultApproaches, isApproachDie } from "../config/approaches.ts";
import type { ConditionId, Conditions, RestrictedFeature, TraitKind } from "../config/conditions.ts";
import { CONDITIONS, CONDITION_DEFINITIONS, defaultConditions } from "../config/conditions.ts";
import { defaultBackgrounds, type Backgrounds } from "./backgrounds.ts";
import { defaultPowerState, type PowerState } from "./powers.ts";

import { defaultSocialState, type SocialState } from "./social.ts";

import { defaultProgression, type ProgressionState } from "./progression.ts";

export const MAX_WOUNDS = 3;

export interface CharacterState {
  approaches: Approaches;
  backgrounds: Backgrounds;
  powers: PowerState;
  social: SocialState;
  progression: ProgressionState;
  personality: string[];
  training: string[];
  conditions: Conditions;
  wounds: string[];
  outOfPlay: boolean;
}

export type CharacterCommand =
  | { type: "setApproach"; approach: Approach; die: ApproachDie }
  | { type: "addTrait"; kind: TraitKind; text: string }
  | { type: "removeTrait"; kind: TraitKind; index: number }
  | { type: "sufferCondition"; condition: ConditionId }
  | { type: "removeCondition"; condition: ConditionId }
  | { type: "sufferWound"; description?: string }
  | { type: "healWound"; index: number }
  | { type: "returnToPlay" };

export const createCharacterState = (): CharacterState => {
  return {
    approaches: defaultApproaches(),
    backgrounds: defaultBackgrounds(),
    powers: defaultPowerState(),
    social: defaultSocialState(),
    progression: defaultProgression(),
    personality: [],
    training: [],
    conditions: defaultConditions(),
    wounds: [],
    outOfPlay: false,
  };
};

export const canAct = (state: Pick<CharacterState, "outOfPlay">): boolean => {
  return !state.outOfPlay;
};

export const conditionModifier = (
  state: Pick<CharacterState, "conditions">,
  approach: Approach,
  ignored: readonly ConditionId[] = []
): number => {
  return CONDITIONS.reduce(
    (sum, id) =>
      sum -
      Number(state.conditions[id] && !ignored.includes(id) && !!CONDITION_DEFINITIONS[id].penalty?.includes(approach)),
    0
  );
};

export const isFeatureBlocked = (
  state: Pick<CharacterState, "conditions">,
  feature: RestrictedFeature,
  ignored: readonly ConditionId[] = []
): boolean => {
  return CONDITIONS.some(
    (id) => state.conditions[id] && !ignored.includes(id) && CONDITION_DEFINITIONS[id].blocks === feature
  );
};

const removeAt = <T>(values: readonly T[], index: number): T[] => {
  if (!Number.isInteger(index) || index < 0 || index >= values.length) return [...values];
  return values.filter((_, i) => i !== index);
};

export const transition = (state: CharacterState, command: CharacterCommand): CharacterState => {
  switch (command.type) {
    case "setApproach":
      if (!APPROACHES.includes(command.approach) || !isApproachDie(command.die))
        throw new Error("Invalid approach die");
      return {
        ...state,
        approaches: { ...state.approaches, [command.approach]: command.die },
      };

    case "addTrait": {
      const text = command.text.trim();
      if (!text || state[command.kind].includes(text)) return state;
      return { ...state, [command.kind]: [...state[command.kind], text] };
    }

    case "removeTrait":
      return {
        ...state,
        [command.kind]: removeAt(state[command.kind], command.index),
      };

    case "sufferCondition":
      if (state.conditions[command.condition]) return transition(state, { type: "sufferWound" });
      return {
        ...state,
        conditions: { ...state.conditions, [command.condition]: true },
      };

    case "removeCondition":
      return {
        ...state,
        conditions: { ...state.conditions, [command.condition]: false },
      };

    case "sufferWound":
      if (state.outOfPlay) return state;
      if (state.wounds.length >= MAX_WOUNDS) return { ...state, outOfPlay: true };
      return {
        ...state,
        wounds: [...state.wounds, command.description?.trim() ?? ""],
      };

    case "healWound":
      return { ...state, wounds: removeAt(state.wounds, command.index) };

    case "returnToPlay":
      return { ...state, outOfPlay: false };
  }
};
