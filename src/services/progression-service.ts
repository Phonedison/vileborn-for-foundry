import type { VilebornActor } from "../documents/actor.ts";
import { planProgression, type ProgressionAction } from "../rules/progression.ts";
import { queueCharacterUpdate } from "./character-service.ts";

export const commitProgression = (
  actor: VilebornActor,
  action: ProgressionAction,
  isGM: () => boolean,
  expected: string
): Promise<void> =>
  queueCharacterUpdate(actor, async () => {
    const before = actor.characterState;

    if (JSON.stringify(before) !== expected) throw new Error("VILEBORN.Progression.Changed");

    const after = planProgression(before, actor.items.contents, action, isGM());
    const patch: Record<string, unknown> = {};

    for (const key of ["progression", "social", "powers", "approaches", "personality", "training", "wounds"] as const) {
      if (before[key] !== after[key]) patch[`system.${key}`] = after[key];
    }

    if (Object.keys(patch).length) await actor.update(patch);
  });
