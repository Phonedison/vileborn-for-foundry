import type { VilebornActor } from "../documents/actor.ts";
import { planSocialAction, type SocialAction } from "../rules/social.ts";
import { queueCharacterUpdate } from "./character-service.ts";

export const commitSocialAction = (
  actor: VilebornActor,
  action: SocialAction,
  isGM: () => boolean,
  expected?: string
): Promise<void> =>
  queueCharacterUpdate(actor, async () => {
    if (action.type === "addBond" && action.targetUuid === actor.uuid) throw new Error("VILEBORN.Social.Invalid");
    const before = actor.characterState;
    if (
      expected !== undefined &&
      expected !==
        JSON.stringify({
          social: before.social,
          wounds: before.wounds,
          conditions: before.conditions,
          outOfPlay: before.outOfPlay,
        })
    )
      throw new Error("VILEBORN.Social.Changed");
    const after = planSocialAction(before, action, isGM());
    const patch: Record<string, unknown> = {};
    if (before.social !== after.social) patch["system.social"] = after.social;
    if (before.wounds !== after.wounds) patch["system.wounds"] = after.wounds;
    if (before.conditions !== after.conditions) patch["system.conditions"] = after.conditions;
    if (Object.keys(patch).length) await actor.update(patch);
  });
