import type { VilebornActor } from "../documents/actor.ts";
import type { CharacterState } from "../rules/character.ts";
import { buildPlan, type RollRequest } from "../rules/dice/engine.ts";
import {
  planHeritageExploration,
  planPowerUse,
  planSessionReset,
  planYieldImpulse,
  validateImpulseResistance,
  type PowerInfo,
  type PowerState,
} from "../rules/powers.ts";
import { queueCharacterUpdate } from "./character-service.ts";

export type PowerAction = { type: "use"; itemId: string } | { type: "yield" } | { type: "sessionReset" };

export type PowerActionPreview = { before: PowerState; powers: PowerState; impulse: string } & (
  | { type: "use"; power: PowerInfo }
  | { type: "yield" | "sessionReset" }
);

export const previewPowerAction = (actor: VilebornActor, action: PowerAction, isGM: boolean): PowerActionPreview => {
  const state = actor.characterState;
  const base = { before: state.powers, impulse: state.backgrounds.heritage.impulse };
  switch (action.type) {
    case "use":
      return { ...base, ...planPowerUse(state, actor.items.contents, action.itemId), type: action.type };
    case "yield":
      return { ...base, powers: planYieldImpulse(state), type: action.type };
    case "sessionReset":
      return { ...base, powers: planSessionReset(state, isGM), type: action.type };
  }
};

const persistPowers = async (actor: VilebornActor, before: PowerState, next: PowerState): Promise<void> => {
  const patch: Record<string, unknown> = {};

  if (before.heritageMarks !== next.heritageMarks) patch["system.powers.heritageMarks"] = next.heritageMarks;

  if (JSON.stringify(before.markedGifts) !== JSON.stringify(next.markedGifts))
    patch["system.powers.markedGifts"] = next.markedGifts;

  if (JSON.stringify(before.usedAbilities) !== JSON.stringify(next.usedAbilities))
    patch["system.powers.usedAbilities"] = next.usedAbilities;

  if (Object.keys(patch).length) await actor.update(patch);
};

export const commitPowerAction = async (
  actor: VilebornActor,
  action: PowerAction,
  expected: string,
  isGM: () => boolean
): Promise<PowerActionPreview> => {
  let result: PowerActionPreview | undefined;
  await queueCharacterUpdate(actor, async () => {
    const plan = previewPowerAction(actor, action, isGM());
    if (JSON.stringify(plan) !== expected) throw new Error("VILEBORN.Power.Changed");
    await persistPowers(actor, plan.before, plan.powers);
    result = plan;
  });
  if (!result) throw new Error("VILEBORN.Power.Changed");
  return result;
};

export const reserveHeritageRoll = async (
  actor: VilebornActor,
  request: RollRequest,
  expectedMarks: number
): Promise<CharacterState> => {
  let snapshot: CharacterState | undefined;
  await queueCharacterUpdate(actor, async () => {
    const state = actor.characterState;
    if (state.powers.heritageMarks !== expectedMarks) throw new Error("VILEBORN.Power.Changed");

    const plan = planHeritageExploration(state);
    if (!request.heritage || request.kind !== "dark" || request.darkness !== plan.threshold)
      throw new Error("VILEBORN.Power.Changed");

    const next = { ...state, powers: plan.powers };
    buildPlan(next, request);

    await persistPowers(actor, state.powers, plan.powers);
    snapshot = next;
  });
  if (!snapshot) throw new Error("VILEBORN.Power.Changed");
  return snapshot;
};

export const snapshotImpulseRoll = async (
  actor: VilebornActor,
  request: RollRequest,
  expectedPowers: string
): Promise<CharacterState> => {
  let snapshot: CharacterState | undefined;
  await queueCharacterUpdate(actor, async () => {
    const state = actor.characterState;
    if (
      JSON.stringify(state.powers) !== expectedPowers ||
      !request.impulse ||
      request.kind !== "reaction" ||
      request.approach !== "will" ||
      request.difficulty !== validateImpulseResistance(state)
    )
      throw new Error("VILEBORN.Power.Changed");
    buildPlan(state, request);
    snapshot = state;
  });
  if (!snapshot) throw new Error("VILEBORN.Power.Changed");
  return snapshot;
};
