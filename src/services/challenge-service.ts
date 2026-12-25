import type { VilebornActor } from "../documents/actor.ts";
import { planChallenge, type ChallengeAction, type ChallengeState } from "../rules/challenges.ts";
import { queueCharacterUpdate } from "./character-service.ts";

export const commitChallenge = (
  actor: VilebornActor,
  operation: (state: ChallengeState) => ChallengeState,
  isGM: () => boolean,
  expected?: string,
  name?: string
): Promise<void> =>
  queueCharacterUpdate(actor, async () => {
    if (!isGM() || actor.type !== "challenge") throw new Error("VILEBORN.Error.Permission");

    const before = actor.challengeState;

    if (expected !== undefined && JSON.stringify(before) !== expected) throw new Error("VILEBORN.Challenge.Changed");

    const after = operation(before);
    const patch: Record<string, unknown> = {};

    for (const key of Object.keys(after) as (keyof ChallengeState)[]) {
      if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) patch[`system.${key}`] = after[key];
    }

    if (name !== undefined && name !== actor.name) patch.name = name;
    if (Object.keys(patch).length) await actor.update(patch);
  });

export const commitChallengeAction = (
  actor: VilebornActor,
  action: ChallengeAction,
  isGM: () => boolean,
  expected?: string
) => commitChallenge(actor, (state) => planChallenge(state, action, isGM()), isGM, expected);
