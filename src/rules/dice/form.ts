import type { Approach } from "../../config/approaches.ts";
import { isApproach } from "../../config/approaches.ts";
import type { DarkThreshold, RollKind, RollRequest } from "./engine.ts";
import { DARK_THRESHOLDS, DIFFICULTIES } from "./engine.ts";

const integer = (value: unknown): number => {
  if (typeof value !== "string" || !/^[+-]?\d+$/.test(value.trim()))
    throw new Error("Invalid integer field");
  const n = Number(value);
  if (!Number.isSafeInteger(n)) throw new Error("Invalid integer field");
  return n;
};

const checkbox = (value: unknown): boolean => {
  if (value === undefined) return false;
  if (value === "on") return true;
  throw new Error("Invalid checkbox field");
};

export const parseRollForm = (
  approach: Approach,
  kind: RollKind,
  data: Record<string, unknown>,
): RollRequest => {
  if (!isApproach(approach) || !["test", "reaction", "dark"].includes(kind))
    throw new Error("Invalid roll kind or approach");

  const reaction = kind === "reaction";
  const base = integer(data.difficulty);

  if (!reaction && !DIFFICULTIES.some((n) => n === base))
    throw new Error("Invalid base difficulty");

  const difficulty = base + (reaction ? 0 : integer(data.difficultyAdjustment));

  if (!Number.isSafeInteger(difficulty)) throw new Error("Invalid difficulty");

  const advantages = integer(data.advantages);
  const disadvantages = integer(data.disadvantages);

  if (advantages < 0 || disadvantages < 0)
    throw new Error("Invalid advantage sources");

  const darkness = kind === "dark" ? integer(data.darkness) : 6;

  if (!DARK_THRESHOLDS.some((n) => n === darkness))
    throw new Error("Invalid darkness threshold");

  if (data.objective !== undefined && typeof data.objective !== "string")
    throw new Error("Invalid objective");

  return {
    kind,
    approach,
    difficulty,
    modifier: integer(data.modifier),
    advantages,
    disadvantages,
    darkness: darkness as DarkThreshold,
    personality: !reaction && checkbox(data.personality),
    training: !reaction && checkbox(data.training),
    objective: typeof data.objective === "string" ? data.objective : "",
  };
};
