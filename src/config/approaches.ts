export const APPROACHES = [
  "strength",
  "will",
  "influence",
  "reason",
  "precision",
  "subterfuge",
] as const;

export const APPROACH_DICE = [6, 8, 10] as const;

export type Approach = (typeof APPROACHES)[number];

export type ApproachDie = (typeof APPROACH_DICE)[number];

export type Approaches = Record<Approach, ApproachDie>;

export const APPROACH_LABELS = {
  strength: "VILEBORN.Approach.Strength",
  will: "VILEBORN.Approach.Will",
  influence: "VILEBORN.Approach.Influence",
  reason: "VILEBORN.Approach.Reason",
  precision: "VILEBORN.Approach.Precision",
  subterfuge: "VILEBORN.Approach.Subterfuge",
} as const satisfies Record<Approach, string>;

export const isApproach = (value: unknown): value is Approach => {
  return APPROACHES.some((id) => id === value);
};

export const isApproachDie = (value: unknown): value is ApproachDie => {
  return APPROACH_DICE.some((die) => die === value);
};

export const stepDie = (die: ApproachDie, direction: 1 | -1): ApproachDie => {
  return APPROACH_DICE[
    Math.max(0, Math.min(2, APPROACH_DICE.indexOf(die) + direction))
  ]!;
};

export const defaultApproaches = (): Approaches => {
  return {
    strength: 6,
    will: 6,
    influence: 6,
    reason: 6,
    precision: 6,
    subterfuge: 6,
  };
};
