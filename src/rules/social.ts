import type { ConditionId } from "../config/conditions.ts";
import { isCondition } from "../config/conditions.ts";
import type { CharacterState } from "./character.ts";
import { isFeatureBlocked, transition } from "./character.ts";
import type { Outcome, RollPlan } from "./dice/engine.ts";

export interface Bond {
  targetUuid: string;
  name: string;
  strength: number;
  marked: boolean;
}
export interface Motivation {
  text: string;
  marked: boolean;
}
export interface Resource {
  name: string;
  details: string;
  consumable: boolean;
}
export interface SocialState {
  bonds: Bond[];
  aspiration: Motivation;
  duty: Motivation;
  resources: Resource[];
}
export type MotivationKind = "aspiration" | "duty";
export const defaultSocialState = (): SocialState => ({
  bonds: [],
  aspiration: { text: "", marked: false },
  duty: { text: "", marked: false },
  resources: [],
});

export const validBondStrength = (n: unknown): boolean =>
  typeof n === "number" && Number.isInteger(n) && n >= 4 && n <= 10;

const fail = (): never => {
  throw new Error("VILEBORN.Social.Invalid");
};

const requireGM = (isGM: boolean): void => {
  if (!isGM) throw new Error("VILEBORN.Error.Permission");
};

const requireAvailable = (state: CharacterState, feature: "bonds" | "motivations"): void => {
  if (state.outOfPlay || isFeatureBlocked(state, feature)) throw new Error("VILEBORN.Social.Blocked");
};

export type SocialAction =
  | { type: "addBond"; targetUuid: string; name: string }
  | { type: "changeBond"; targetUuid: string; delta: 1 | -1 }
  | { type: "removeBond"; targetUuid: string }
  | { type: "resetBonds" }
  | { type: "spendBond"; targetUuid: string; strength: number }
  | { type: "setMotivation"; kind: MotivationKind; text: string }
  | { type: "restoreMotivation"; kind: MotivationKind }
  | { type: "useAspiration"; index: number }
  | { type: "useDuty"; condition: ConditionId }
  | { type: "addResource"; name: string; details: string; consumable: boolean }
  | { type: "useResource" | "removeResource"; index: number; expected: Resource };

export const planSocialAction = (state: CharacterState, action: SocialAction, isGM: boolean): CharacterState => {
  const social = state.social;
  switch (action.type) {
    case "addBond": {
      const name = action.name.trim();
      if (!name || !action.targetUuid || social.bonds.some((b) => b.targetUuid === action.targetUuid)) return fail();
      return {
        ...state,
        social: {
          ...social,
          bonds: [...social.bonds, { targetUuid: action.targetUuid, name, strength: 4, marked: false }],
        },
      };
    }

    case "changeBond": {
      requireGM(isGM);
      const bond = social.bonds.find((b) => b.targetUuid === action.targetUuid);
      if (!bond || ![1, -1].includes(action.delta) || !validBondStrength(bond.strength + action.delta)) return fail();
      return {
        ...state,
        social: {
          ...social,
          bonds: social.bonds.map((b) => (b === bond ? { ...b, strength: b.strength + action.delta } : b)),
        },
      };
    }

    case "removeBond":
      requireGM(isGM);
      if (!social.bonds.some((b) => b.targetUuid === action.targetUuid)) return fail();
      return { ...state, social: { ...social, bonds: social.bonds.filter((b) => b.targetUuid !== action.targetUuid) } };

    case "resetBonds":
      requireGM(isGM);
      return { ...state, social: { ...social, bonds: social.bonds.map((b) => ({ ...b, marked: false })) } };

    case "spendBond": {
      requireGM(isGM);
      requireAvailable(state, "bonds");
      const bond = social.bonds.find((b) => b.targetUuid === action.targetUuid);
      if (!bond || bond.marked || !validBondStrength(bond.strength) || bond.strength !== action.strength) return fail();
      return {
        ...state,
        social: { ...social, bonds: social.bonds.map((b) => (b === bond ? { ...b, marked: true } : b)) },
      };
    }

    case "setMotivation": {
      if (action.kind === "duty" || social[action.kind].text) requireGM(isGM);
      const text = action.text.trim();
      if (!text || text === social[action.kind].text) return fail();
      return { ...state, social: { ...social, [action.kind]: { text, marked: social[action.kind].marked } } };
    }

    case "restoreMotivation":
      requireGM(isGM);
      if (!social[action.kind].text || !social[action.kind].marked) return fail();
      return { ...state, social: { ...social, [action.kind]: { ...social[action.kind], marked: false } } };

    case "useAspiration":
      requireAvailable(state, "motivations");
      if (
        !social.aspiration.text ||
        social.aspiration.marked ||
        !Number.isInteger(action.index) ||
        action.index < 0 ||
        action.index >= state.wounds.length
      )
        return fail();
      return {
        ...transition(state, { type: "healWound", index: action.index }),
        social: { ...social, aspiration: { ...social.aspiration, marked: true } },
      };

    case "useDuty":
      requireAvailable(state, "motivations");
      if (
        !social.duty.text ||
        social.duty.marked ||
        !isCondition(action.condition) ||
        !state.conditions[action.condition]
      )
        return fail();
      return {
        ...transition(state, { type: "removeCondition", condition: action.condition }),
        social: { ...social, duty: { ...social.duty, marked: true } },
      };

    case "addResource": {
      requireGM(isGM);
      const name = action.name.trim();
      if (!name || typeof action.consumable !== "boolean") return fail();
      return {
        ...state,
        social: {
          ...social,
          resources: [...social.resources, { name, details: action.details.trim(), consumable: action.consumable }],
        },
      };
    }

    case "useResource":
    case "removeResource": {
      requireGM(isGM);
      const resource = social.resources[action.index];
      if (!Number.isInteger(action.index) || !resource || JSON.stringify(resource) !== JSON.stringify(action.expected))
        return fail();
      return resource.consumable || action.type === "removeResource"
        ? { ...state, social: { ...social, resources: social.resources.filter((_, i) => i !== action.index) } }
        : state;
    }
  }
};

export const bondSupportDice = (
  supporter: CharacterState,
  supporterUuid: string,
  targetUuid: string,
  outcome: Outcome
): { index: number; before: number; strength: number }[] => {
  if (
    !supporterUuid ||
    !targetUuid ||
    supporterUuid === targetUuid ||
    supporter.outOfPlay ||
    isFeatureBlocked(supporter, "bonds")
  )
    return [];
  const bond = supporter.social.bonds.find((b) => b.targetUuid === targetUuid && !b.marked);
  if (!bond || !validBondStrength(bond.strength)) return [];

  return outcome.dice
    .filter((d) => d.adjusted < bond.strength)
    .map((d) => ({
      index: d.index,
      before: d.adjusted,
      strength: bond.strength,
    }));
};

export const applyBondToOutcome = (plan: RollPlan, outcome: Outcome, index: number, strength: number): Outcome => {
  const die = outcome.dice.find((d) => d.index === index);
  if (!die || !validBondStrength(strength) || strength <= die.adjusted) return fail();

  const dice = outcome.dice.map((d) => (d.index === index ? { ...d, adjusted: strength } : d));
  const candidates =
    plan.heritage && outcome.darknessResult !== null
      ? [
          ...dice,
          {
            index: dice.length,
            natural: outcome.darknessResult,
            adjusted: outcome.darknessResult + plan.totalModifier,
          },
        ]
      : dice;

  const reaction = plan.kind === "reaction";
  const kept = candidates.reduce((best, current) =>
    (reaction && plan.edge === "disadvantage" ? current.adjusted < best.adjusted : current.adjusted > best.adjusted)
      ? current
      : best
  );

  const successes = reaction ? 0 : Number(kept.adjusted >= plan.difficulty);
  const setbacks = reaction ? 0 : Number(kept.adjusted <= plan.difficulty);
  return {
    ...outcome,
    dice,
    kept,
    successes,
    setbacks,
    totalSetbacks: setbacks + outcome.darknessSetbacks,
    reactionPassed: reaction ? kept.adjusted >= plan.difficulty : null,
  };
};
