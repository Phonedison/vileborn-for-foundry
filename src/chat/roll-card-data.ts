import { isApproach, isApproachDie } from "../config/approaches.ts";
import {
  DARK_THRESHOLDS,
  resolveEdge,
  resolveRoll,
  selectKept,
  type DieResult,
  type Outcome,
  type RollPlan,
} from "../rules/dice/engine.ts";
import { applyBondToOutcome } from "../rules/social.ts";

export interface RollCardData {
  version: 1;
  actorUuid: string;
  actorName: string;
  plan: RollPlan;
  outcome: Outcome;
  original: number[];
  challengeUuid?: string;
  bondHistory?: { supporter: string; index: number; before: number; after: number }[];
}

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const integer = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value);

const nonempty = (value: unknown): value is string => typeof value === "string" && !!value.trim();

const sameDie = (value: unknown, expected: DieResult): boolean =>
  record(value) &&
  value.index === expected.index &&
  value.natural === expected.natural &&
  value.adjusted === expected.adjusted;

const sameDice = (value: unknown, expected: readonly DieResult[]): boolean =>
  Array.isArray(value) && value.length === expected.length && expected.every((d, i) => sameDie(value[i], d));

export const parseRollCardData = (value: unknown): RollCardData | null => {
  try {
    if (
      !record(value) ||
      value.version !== 1 ||
      !nonempty(value.actorUuid) ||
      typeof value.actorName !== "string" ||
      !record(value.plan) ||
      !record(value.outcome) ||
      !Array.isArray(value.original) ||
      (value.challengeUuid !== undefined && !nonempty(value.challengeUuid))
    )
      return null;

    const p = value.plan;

    if (
      (p.kind !== "test" && p.kind !== "reaction" && p.kind !== "dark") ||
      !isApproach(p.approach) ||
      !isApproachDie(p.faces) ||
      !integer(p.difficulty) ||
      !integer(p.modifier) ||
      !integer(p.conditionPenalty) ||
      !integer(p.totalModifier) ||
      p.totalModifier !== p.modifier + p.conditionPenalty ||
      !integer(p.totalModifier + (p.heritage ? 12 : p.faces)) ||
      !integer(p.advantages) ||
      !integer(p.disadvantages) ||
      typeof p.personality !== "boolean" ||
      typeof p.training !== "boolean" ||
      typeof p.objective !== "string" ||
      !DARK_THRESHOLDS.some((n) => n === p.darkness) ||
      [p.heritage, p.impulse, p.challengeTable].some((flag) => flag !== undefined && typeof flag !== "boolean") ||
      (p.heritage && p.kind !== "dark") ||
      (p.impulse && (p.kind !== "reaction" || p.approach !== "will")) ||
      (p.challengeTable && (p.kind !== "dark" || p.heritage || p.impulse)) ||
      (p.keepLimit !== undefined && p.keepLimit !== 1 && p.keepLimit !== 2 && p.keepLimit !== 3)
    )
      return null;

    const edge = resolveEdge(p.advantages, p.disadvantages);

    if (
      p.edge !== edge ||
      p.count !==
        (p.kind === "reaction" ? (edge === "neutral" ? 1 : 2) : 1 + Number(p.personality) + Number(p.training)) ||
      (p.kind === "reaction" &&
        (p.personality || p.training || p.conditionPenalty !== 0 || (p.keepLimit !== undefined && p.keepLimit !== 1)))
    )
      return null;

    const plan: RollPlan = {
      kind: p.kind,
      approach: p.approach,
      difficulty: p.difficulty,
      personality: p.personality,
      training: p.training,
      modifier: p.modifier,
      advantages: p.advantages,
      disadvantages: p.disadvantages,
      darkness: p.darkness as RollPlan["darkness"],
      objective: p.objective,
      faces: p.faces,
      count: p.count as number,
      conditionPenalty: p.conditionPenalty,
      totalModifier: p.totalModifier,
      edge,
      ...(p.keepLimit !== undefined ? { keepLimit: p.keepLimit } : {}),
      ...(typeof p.heritage === "boolean" ? { heritage: p.heritage } : {}),
      ...(typeof p.impulse === "boolean" ? { impulse: p.impulse } : {}),
      ...(typeof p.challengeTable === "boolean" ? { challengeTable: p.challengeTable } : {}),
    };

    if (value.original.length !== plan.count || !value.original.every(integer)) return null;

    const original = [...value.original] as number[];

    const o = value.outcome;

    if (o.darknessResult !== null && !integer(o.darknessResult)) return null;

    let reroll: Outcome["reroll"] = null;

    if (o.reroll !== null) {
      if (!record(o.reroll) || !integer(o.reroll.index) || !integer(o.reroll.before) || !integer(o.reroll.after))
        return null;
      reroll = { index: o.reroll.index, before: o.reroll.before, after: o.reroll.after };
    }

    let outcome = resolveRoll(plan, original, o.darknessResult, reroll);

    const bondHistory: NonNullable<RollCardData["bondHistory"]> = [];

    if (value.bondHistory !== undefined) {
      if (!Array.isArray(value.bondHistory) || value.bondHistory.length > 7 * plan.count) return null;
      for (const entry of value.bondHistory) {
        if (
          !record(entry) ||
          typeof entry.supporter !== "string" ||
          !integer(entry.index) ||
          !integer(entry.before) ||
          !integer(entry.after)
        )
          return null;
        const index = entry.index - 1;
        const die = outcome.dice.find((d) => d.index === index);
        if (!die || die.adjusted !== entry.before) return null;
        outcome = applyBondToOutcome(plan, outcome, index, entry.after);
        bondHistory.push({ supporter: entry.supporter, index: entry.index, before: entry.before, after: entry.after });
      }
    }

    if (o.keptDice !== undefined && (!Array.isArray(o.keptDice) || o.keptDice.length < 1 || o.keptDice.length > 3))
      return null;

    outcome = selectKept(plan, outcome, Array.isArray(o.keptDice) ? o.keptDice.length : 1);

    if (
      !sameDice(o.dice, outcome.dice) ||
      !sameDie(o.kept, outcome.kept) ||
      (o.keptDice !== undefined && !sameDice(o.keptDice, outcome.keptDice ?? [outcome.kept])) ||
      o.successes !== outcome.successes ||
      o.setbacks !== outcome.setbacks ||
      o.darknessSetbacks !== outcome.darknessSetbacks ||
      o.totalSetbacks !== outcome.totalSetbacks ||
      o.reactionPassed !== outcome.reactionPassed
    )
      return null;
    return {
      version: 1,
      actorUuid: value.actorUuid,
      actorName: value.actorName,
      plan,
      outcome,
      original,
      ...(value.challengeUuid !== undefined ? { challengeUuid: value.challengeUuid } : {}),
      ...(value.bondHistory !== undefined ? { bondHistory } : {}),
    };
  } catch {
    return null;
  }
};
