import type { Approach, ApproachDie } from "../../config/approaches.ts";
import { isApproach, isApproachDie } from "../../config/approaches.ts";
import type { CharacterState } from "../character.ts";
import { canAct, conditionModifier, isFeatureBlocked } from "../character.ts";
import { hasHeritage, heritageThreshold, validateImpulseResistance } from "../powers.ts";

export const DIFFICULTIES = [4, 5, 6, 7] as const;
export const DARK_THRESHOLDS = [9, 6, 3] as const;

export type RollKind = "test" | "reaction" | "dark";
export type Edge = "advantage" | "disadvantage" | "neutral";
export type DarkThreshold = (typeof DARK_THRESHOLDS)[number];

export interface RollRequest {
  kind: RollKind;
  approach: Approach;
  difficulty: number;
  personality: boolean;
  training: boolean;
  modifier: number;
  advantages: number;
  disadvantages: number;
  darkness: DarkThreshold;
  objective: string;
  heritage?: boolean;
  impulse?: boolean;
  challengeTable?: boolean;
}

export interface RollPlan extends RollRequest {
  faces: ApproachDie;
  count: number;
  conditionPenalty: number;
  totalModifier: number;
  edge: Edge;
  keepLimit?: number;
}

export interface DieResult {
  index: number;
  natural: number;
  adjusted: number;
}

export interface Reroll {
  index: number;
  before: number;
  after: number;
}

export interface Outcome {
  dice: DieResult[];
  kept: DieResult;
  keptDice?: DieResult[];
  successes: number;
  setbacks: number;
  darknessSetbacks: number;
  totalSetbacks: number;
  reactionPassed: boolean | null;
  darknessResult: number | null;
  reroll: Reroll | null;
}

export const resolveEdge = (advantages: number, disadvantages: number): Edge => {
  if (![advantages, disadvantages].every((n) => Number.isSafeInteger(n) && n >= 0))
    throw new Error("Invalid advantage sources");
  return advantages > disadvantages ? "advantage" : advantages < disadvantages ? "disadvantage" : "neutral";
};

export const buildPlan = (state: CharacterState, request: RollRequest): RollPlan => {
  if (!canAct(state)) throw new Error("Out of play");

  if (!isApproach(request.approach) || !["test", "reaction", "dark"].includes(request.kind))
    throw new Error("Invalid roll kind or approach");

  if (!Number.isSafeInteger(request.difficulty) || !Number.isSafeInteger(request.modifier))
    throw new Error("Invalid difficulty or modifier");

  if (
    (request.heritage !== undefined && typeof request.heritage !== "boolean") ||
    (request.impulse !== undefined && typeof request.impulse !== "boolean")
  )
    throw new Error("Invalid power roll flags");
  if (
    request.heritage &&
    (request.kind !== "dark" ||
      !hasHeritage(state) ||
      request.darkness !== heritageThreshold(state.powers.heritageMarks))
  )
    throw new Error("Invalid heritage exploration");
  if (
    request.impulse &&
    (request.kind !== "reaction" ||
      request.approach !== "will" ||
      request.difficulty !== validateImpulseResistance(state))
  )
    throw new Error("Invalid impulse resistance");

  if (
    request.challengeTable !== undefined &&
    (typeof request.challengeTable !== "boolean" ||
      (request.challengeTable && (request.kind !== "dark" || request.heritage || request.impulse)))
  )
    throw new Error("Invalid challenge darkness");
  if (!DARK_THRESHOLDS.includes(request.darkness)) throw new Error("Invalid darkness threshold");

  if (
    typeof request.personality !== "boolean" ||
    typeof request.training !== "boolean" ||
    typeof request.objective !== "string"
  )
    throw new Error("Invalid roll traits or objective");

  const faces = state.approaches[request.approach];

  if (!isApproachDie(faces)) throw new Error("Invalid approach die");

  const edge = resolveEdge(request.advantages, request.disadvantages);
  const reaction = request.kind === "reaction";
  const personality =
    !reaction && request.personality && state.personality.length > 0 && !isFeatureBlocked(state, "personality");
  const training = !reaction && request.training && state.training.length > 0 && !isFeatureBlocked(state, "training");
  const conditionPenalty = reaction ? 0 : conditionModifier(state, request.approach);
  const totalModifier = request.modifier + conditionPenalty;

  if (!Number.isSafeInteger(totalModifier) || !Number.isSafeInteger(totalModifier + (request.heritage ? 12 : faces)))
    throw new Error("Invalid total modifier");

  return {
    ...request,
    personality,
    training,
    faces,
    edge,
    conditionPenalty,
    totalModifier,
    keepLimit: reaction ? 1 : state.progression.stage,
    count: reaction ? (edge === "neutral" ? 1 : 2) : 1 + Number(personality) + Number(training),
  };
};

const validateDice = (plan: RollPlan, dice: readonly number[]): void => {
  if (dice.length !== plan.count || !dice.every((n) => Number.isInteger(n) && n >= 1 && n <= plan.faces))
    throw new Error("Invalid dice results");
};

export const eligibleRerolls = (plan: RollPlan, dice: readonly number[]): number[] => {
  validateDice(plan, dice);
  if (plan.kind === "reaction" || plan.edge === "neutral") return [];
  return dice.flatMap((n, i) =>
    (plan.edge === "advantage" ? n + plan.totalModifier <= plan.difficulty : n + plan.totalModifier >= plan.difficulty)
      ? [i]
      : []
  );
};

export const resolveRoll = (
  plan: RollPlan,
  initial: readonly number[],
  darkness: number | null = null,
  reroll: Reroll | null = null
): Outcome => {
  validateDice(plan, initial);

  const eligible = eligibleRerolls(plan, initial);

  if (plan.edge === "disadvantage" && eligible.length && !reroll) throw new Error("Mandatory reroll missing");

  const values = [...initial];

  if (reroll) {
    if (
      !eligible.includes(reroll.index) ||
      initial[reroll.index] !== reroll.before ||
      !Number.isInteger(reroll.after) ||
      reroll.after < 1 ||
      reroll.after > plan.faces
    )
      throw new Error("Invalid reroll");

    values[reroll.index] = reroll.after;
  }

  if (plan.kind === "dark") {
    if (darkness === null || !Number.isInteger(darkness) || darkness < 1 || darkness > 12)
      throw new Error("Invalid darkness die");
  } else if (darkness !== null) throw new Error("Unexpected darkness die");

  const dice = values.map((natural, index) => ({
    index,
    natural,
    adjusted: natural + plan.totalModifier,
  }));

  const darknessSetbacks = Number(!plan.challengeTable && darkness !== null && darkness >= plan.darkness);

  return {
    dice,
    ...evaluateKept(plan, dice, darkness, darknessSetbacks),
    darknessSetbacks,
    darknessResult: darkness,
    reroll,
  };
};

export const characterDice = (plan: RollPlan, dice: readonly DieResult[], darkness: number | null): DieResult[] => {
  const candidates =
    plan.heritage && darkness !== null
      ? [...dice, { index: dice.length, natural: darkness, adjusted: darkness + plan.totalModifier }]
      : [...dice];
  return candidates.sort((a, b) =>
    plan.kind === "reaction" && plan.edge === "disadvantage" ? a.adjusted - b.adjusted : b.adjusted - a.adjusted
  );
};

export const keepOptions = (plan: RollPlan, dice: readonly DieResult[], darkness: number | null): number[] => {
  const candidates = characterDice(plan, dice, darkness);
  const limit = plan.kind === "reaction" ? 1 : Math.min(plan.keepLimit ?? 1, 3);
  const max = Math.max(1, Math.min(limit, candidates.filter((d) => d.adjusted >= plan.difficulty).length));
  return Array.from({ length: max }, (_, i) => i + 1);
};

export const evaluateKept = (
  plan: RollPlan,
  dice: readonly DieResult[],
  darkness: number | null,
  darknessSetbacks: number,
  count?: number
) => {
  const candidates = characterDice(plan, dice, darkness);
  const options = keepOptions(plan, dice, darkness);
  const preferred = Math.max(
    1,
    Math.min(options.length, candidates.filter((d) => d.adjusted > plan.difficulty).length)
  );
  const selected = count ?? preferred;

  if (!options.includes(selected) || !candidates[0]) throw new Error("Invalid kept dice");

  const keptDice = candidates.slice(0, selected);
  const kept = candidates[0];
  const reaction = plan.kind === "reaction";
  const successes = reaction ? 0 : keptDice.filter((d) => d.adjusted >= plan.difficulty).length;
  const setbacks = reaction ? 0 : keptDice.filter((d) => d.adjusted <= plan.difficulty).length;

  return {
    kept,
    keptDice,
    successes,
    setbacks,
    totalSetbacks: setbacks + darknessSetbacks,
    reactionPassed: reaction ? kept.adjusted >= plan.difficulty : null,
  };
};

export const selectKept = (plan: RollPlan, outcome: Outcome, count: number): Outcome => ({
  ...outcome,
  ...evaluateKept(plan, outcome.dice, outcome.darknessResult, outcome.darknessSetbacks, count),
});

export const compareHighs = (values: readonly number[]): number[] => {
  if (!values.length || !values.every(Number.isSafeInteger)) throw new Error("Invalid opposition results");

  const max = Math.max(...values);

  return values.flatMap((value, index) => (value === max ? [index] : []));
};
