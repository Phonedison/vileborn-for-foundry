import { APPROACHES, type Approach } from "../config/approaches.ts";
import { compareHighs, type Outcome, type RollKind } from "./dice/engine.ts";

export interface ChallengeEffect {
  at: number;
  text: string;
}
export interface DarknessEffect extends ChallengeEffect {
  exact: boolean;
}
export interface Contribution {
  messageId: string;
  successes: number;
  setbacks: number;
  darkness: number;
  table: boolean;
  counts: boolean;
}
export interface ChallengeState {
  category: string;
  description: string;
  specialRules: string;
  setbackGuide: string;
  reference: string;
  goal: number;
  manual: number;
  round: number;
  modifiers: Record<Approach, number>;
  darkness: boolean;
  triggers: ChallengeEffect[];
  effects: DarknessEffect[];
  acknowledged: number[];
  contributions: Contribution[];
}

export const validGoal = (v: unknown): boolean =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 1 && v <= 100;

export const validAdjustment = (v: unknown): boolean =>
  typeof v === "number" && Number.isSafeInteger(v) && Math.abs(v) <= 100;

export const validRound = (v: unknown): boolean => typeof v === "number" && Number.isSafeInteger(v) && v >= 1;

const invalid = (): never => {
  throw new Error("VILEBORN.Challenge.Invalid");
};

const integer = (v: unknown): number => {
  if (typeof v !== "string" || !/^[+-]?\d+$/.test(v.trim())) return invalid();
  const n = Number(v);
  if (!Number.isSafeInteger(n)) return invalid();
  return n;
};

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : invalid());

export const defaultChallenge = (): ChallengeState => ({
  category: "",
  description: "",
  specialRules: "",
  setbackGuide: "",
  reference: "",
  goal: 6,
  manual: 0,
  round: 1,
  modifiers: { strength: 0, will: 0, influence: 0, reason: 0, precision: 0, subterfuge: 0 },
  darkness: false,
  triggers: [],
  effects: [],
  acknowledged: [],
  contributions: [],
});

export const challengeProgress = (state: ChallengeState): number =>
  state.manual + state.contributions.reduce((n, c) => n + (c.counts ? c.successes : 0), 0);

export const pendingTriggers = (state: ChallengeState): ChallengeEffect[] =>
  state.triggers.filter((t) => t.at <= challengeProgress(state) && !state.acknowledged.includes(t.at));

export const darknessEffects = (state: ChallengeState, result: number): DarknessEffect[] => {
  if (!Number.isInteger(result) || result < 1 || result > 12) return invalid();
  return state.effects.filter((e) => (e.exact ? result === e.at : result >= e.at)).sort((a, b) => b.at - a.at);
};

const parseRows = (raw: unknown, max: number, darkness: boolean): DarknessEffect[] => {
  const rows = text(raw)
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((line) => {
      const match = /^(\d+)(\+?)\s*:\s*(.+)$/.exec(line);
      if (!match) return invalid();
      const at = Number(match[1]);
      const value = match[3]!.trim();
      if (!Number.isSafeInteger(at) || at < 1 || at > max || !value || (!darkness && match[2])) return invalid();
      return { at, exact: !match[2], text: value };
    });
  if (new Set(rows.map((r) => r.at)).size !== rows.length) return invalid();
  return rows.sort((a, b) => a.at - b.at);
};

export const parseChallengeDefinition = (state: ChallengeState, read: (key: string) => unknown): ChallengeState => {
  const goal = integer(read("goal"));
  if (!validGoal(goal)) return invalid();

  const modifiers = { ...state.modifiers };

  for (const approach of APPROACHES) {
    const value = integer(read(approach));
    if (!validAdjustment(value)) return invalid();
    modifiers[approach] = value;
  }

  const triggers = parseRows(read("triggers"), goal, false).map(({ at, text }) => ({ at, text }));
  const effects = parseRows(read("effects"), 12, true);

  const darknessInput = read("darkness");
  if (darknessInput !== "on" && darknessInput !== "") return invalid();

  const darkness = darknessInput === "on";
  if ((!darkness && effects.length) || (darkness && !effects.length)) return invalid();

  const acknowledged = state.acknowledged.filter((at) =>
    triggers.some((t) => t.at === at && state.triggers.some((old) => old.at === at && old.text === t.text))
  );
  return {
    ...state,
    goal,
    modifiers,
    triggers,
    effects,
    darkness,
    acknowledged,
    category: text(read("category")),
    description: text(read("description")),
    specialRules: text(read("specialRules")),
    setbackGuide: text(read("setbackGuide")),
    reference: text(read("reference")),
  };
};

export type ChallengeAction =
  | { type: "adjust"; delta: number }
  | { type: "round" }
  | { type: "acknowledge"; at: number }
  | { type: "record"; entry: Contribution }
  | { type: "remove"; messageId: string };

export const planChallenge = (state: ChallengeState, action: ChallengeAction, gm: boolean): ChallengeState => {
  if (!gm) throw new Error("VILEBORN.Error.Permission");
  let next: ChallengeState;
  switch (action.type) {
    case "adjust":
      if (!Number.isSafeInteger(action.delta) || action.delta === 0 || Math.abs(action.delta) > 100) return invalid();
      next = { ...state, manual: state.manual + action.delta };
      break;

    case "round":
      if (!validRound(state.round + 1)) return invalid();
      next = { ...state, round: state.round + 1 };
      break;

    case "acknowledge":
      if (!pendingTriggers(state).some((t) => t.at === action.at)) return invalid();
      next = { ...state, acknowledged: [...state.acknowledged, action.at] };
      break;

    case "record": {
      const e = action.entry;
      if (
        !e.messageId ||
        !Number.isSafeInteger(e.successes) ||
        e.successes < 0 ||
        e.successes > 3 ||
        !Number.isSafeInteger(e.setbacks) ||
        e.setbacks < 0 ||
        e.setbacks > 4 ||
        !Number.isInteger(e.darkness) ||
        e.darkness < 0 ||
        e.darkness > 12 ||
        typeof e.table !== "boolean" ||
        typeof e.counts !== "boolean" ||
        (e.table && e.darkness === 0)
      )
        return invalid();

      const old = state.contributions.find((c) => c.messageId === e.messageId);
      if (
        old &&
        old.successes === e.successes &&
        old.setbacks === e.setbacks &&
        old.darkness === e.darkness &&
        old.table === e.table &&
        old.counts === e.counts
      )
        return state;
      next = { ...state, contributions: [...state.contributions.filter((c) => c.messageId !== e.messageId), { ...e }] };
      break;
    }

    case "remove":
      if (!state.contributions.some((c) => c.messageId === action.messageId)) return invalid();
      next = { ...state, contributions: state.contributions.filter((c) => c.messageId !== action.messageId) };
      break;

    default:
      return invalid();
  }

  const progress = challengeProgress(next);
  if (!Number.isSafeInteger(next.manual) || !Number.isSafeInteger(progress) || progress < 0) return invalid();

  return next;
};

export const contributionFromRoll = (
  messageId: string,
  kind: RollKind,
  outcome: Outcome,
  table = false,
  counts = true
): Contribution => {
  if (kind !== "test" && kind !== "dark") return invalid();
  return {
    messageId,
    successes: outcome.successes,
    setbacks: outcome.totalSetbacks,
    darkness: outcome.darknessResult ?? 0,
    table,
    counts,
  };
};

export const compareOpposition = (a: Outcome, b: Outcome): { values: number[]; winners: number[] } => {
  const values = [a.kept.adjusted, b.kept.adjusted];
  return { values, winners: compareHighs(values) };
};
