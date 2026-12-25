import { isApproach, stepDie } from "../config/approaches.ts";
import { itemSlug, matchesPower, type BackgroundItem } from "./backgrounds.ts";
import type { CharacterState } from "./character.ts";

export const STAGES = [1, 2, 3] as const;

export type Stage = (typeof STAGES)[number];

export const GRANT_KINDS = ["approach", "personality", "training", "gift"] as const;

export type GrantKind = (typeof GRANT_KINDS)[number];

export interface Grant {
  stage: Stage;
  session: number;
  kind: GrantKind;
  value: string;
}
export interface ProgressionState {
  stage: Stage;
  mode: "acts" | "rapid";
  session: number;
  grants: Grant[];
  doses: number;
  dependency: number;
  pendingHealing: number;
}
export const defaultProgression = (): ProgressionState => ({
  stage: 1,
  mode: "acts",
  session: 1,
  grants: [],
  doses: 0,
  dependency: 0,
  pendingHealing: 0,
});

export const validStage = (value: unknown): value is Stage => STAGES.some((stage) => stage === value);

export const validCounter = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

export const validSession = (value: unknown): value is number => validCounter(value) && value > 0;

export const learnedGiftIds = (state: CharacterState): string[] =>
  state.backgrounds.heritage.itemId
    ? [
        ...new Set(
          [
            state.backgrounds.heritage.powerId,
            ...state.progression.grants.filter((g) => g.kind === "gift").map((g) => g.value),
          ].filter(Boolean)
        ),
      ]
    : [];

export const eligibleGifts = (state: CharacterState, items: readonly BackgroundItem[]): BackgroundItem[] => {
  const heritage = items.find((i) => i.id === state.backgrounds.heritage.itemId && i.type === "heritage");
  if (!heritage) return [];
  const learned = items.filter((i) => !!i.id && learnedGiftIds(state).includes(i.id));
  return items.filter(
    (i) =>
      !!i.id &&
      matchesPower(heritage, i) &&
      !learnedGiftIds(state).includes(i.id) &&
      !learned.some((g) => itemSlug(g) === itemSlug(i))
  );
};

export const canGrant = (p: ProgressionState, kind: GrantKind): boolean =>
  p.mode === "acts"
    ? !p.grants.some((g) => g.stage === p.stage && g.kind === kind)
    : !p.grants.some((g) => g.session === p.session) && p.grants.filter((g) => g.kind === kind).length < 3;

export const DEVANEIO_METHODS = { inhale: 12, drink: 8, inject: 6 } as const;

export type DevaneioMethod = keyof typeof DEVANEIO_METHODS;

export const isDevaneioMethod = (value: unknown): value is DevaneioMethod =>
  typeof value === "string" && Object.hasOwn(DEVANEIO_METHODS, value);

export type ProgressionAction =
  | { type: "advance" }
  | { type: "sync"; stage: Stage; mode: ProgressionState["mode"]; session: number }
  | { type: "rapid" }
  | { type: "session" }
  | { type: "grant"; kind: GrantKind; value: string }
  | { type: "dose" }
  | { type: "consume"; method: DevaneioMethod; result: number }
  | { type: "heal" }
  | { type: "withdrawal" };
const fail = (): never => {
  throw new Error("VILEBORN.Progression.Invalid");
};

const healed = (state: CharacterState): CharacterState => ({
  ...state,
  wounds: [],
  powers: { ...state.powers, heritageMarks: 0, markedGifts: [] },
});

export const planProgression = (
  state: CharacterState,
  items: readonly BackgroundItem[],
  action: ProgressionAction,
  isGM: boolean
): CharacterState => {
  if (!isGM) throw new Error("VILEBORN.Error.Permission");
  const p = state.progression;
  switch (action.type) {
    case "advance": {
      const stage = p.stage + 1;

      if (!validStage(stage)) return fail();

      return {
        ...state,
        progression: { ...p, stage },
        social:
          p.mode === "acts"
            ? { ...state.social, bonds: state.social.bonds.map((b) => ({ ...b, marked: false })) }
            : state.social,
      };
    }
    case "sync": {
      if (
        !validStage(action.stage) ||
        !validSession(action.session) ||
        !["acts", "rapid"].includes(action.mode) ||
        action.stage < p.stage ||
        action.session < p.session
      )
        return fail();

      if (
        action.mode !== p.mode &&
        !(action.mode === "rapid" && p.mode === "acts" && p.stage === 1 && !p.grants.length)
      )
        return fail();

      if (action.stage === p.stage && action.session === p.session && action.mode === p.mode) return state;

      return {
        ...state,
        progression: { ...p, stage: action.stage, session: action.session, mode: action.mode },
        social:
          action.mode === "acts" && action.stage > p.stage
            ? { ...state.social, bonds: state.social.bonds.map((b) => ({ ...b, marked: false })) }
            : state.social,
        powers: action.session > p.session ? { ...state.powers, usedAbilities: [] } : state.powers,
      };
    }

    case "rapid":
      if (p.stage !== 1 || p.grants.length || p.mode !== "acts") return fail();
      return { ...state, progression: { ...p, mode: "rapid" } };

    case "session":
      if (!validSession(p.session + 1)) return fail();
      return {
        ...state,
        progression: { ...p, session: p.session + 1 },
        powers: { ...state.powers, usedAbilities: [] },
      };

    case "grant": {
      if (
        !state.backgrounds.origin.itemId ||
        !state.backgrounds.heritage.itemId ||
        !GRANT_KINDS.includes(action.kind) ||
        !canGrant(p, action.kind)
      )
        return fail();

      const value = action.value.trim();

      if (!value) return fail();

      let next = state;

      if (action.kind === "approach") {
        if (!isApproach(value) || state.approaches[value] === 10) return fail();
        next = { ...state, approaches: { ...state.approaches, [value]: stepDie(state.approaches[value], 1) } };
      } else if (action.kind === "gift") {
        if (!eligibleGifts(state, items).some((i) => i.id === value)) return fail();
      } else {
        if (state[action.kind].includes(value)) return fail();
        next = { ...state, [action.kind]: [...state[action.kind], value] };
      }
      return {
        ...next,
        progression: { ...p, grants: [...p.grants, { stage: p.stage, session: p.session, kind: action.kind, value }] },
      };
    }

    case "dose":
      if (!validCounter(p.doses + 1)) return fail();
      return { ...state, progression: { ...p, doses: p.doses + 1 } };

    case "consume": {
      if (
        !isDevaneioMethod(action.method) ||
        p.doses < 1 ||
        !Number.isInteger(action.result) ||
        action.result < 1 ||
        action.result > DEVANEIO_METHODS[action.method]
      )
        return fail();

      const delayed = action.method !== "inject";
      const dependency = p.dependency + Number(action.result <= p.stage);
      const pendingHealing = p.pendingHealing + Number(delayed);

      if (!validCounter(dependency) || !validCounter(pendingHealing)) return fail();

      return {
        ...(delayed ? state : healed(state)),
        progression: { ...p, doses: p.doses - 1, dependency, pendingHealing },
      };
    }

    case "heal":
      if (!p.pendingHealing) return fail();
      return { ...healed(state), progression: { ...p, pendingHealing: p.pendingHealing - 1 } };

    case "withdrawal":
      if (!p.dependency) return fail();
      return { ...state, progression: { ...p, dependency: p.dependency - 1 } };
  }
};
