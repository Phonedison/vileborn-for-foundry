import type { VilebornActor } from "../documents/actor.ts";
import type { CharacterCommand } from "../rules/character.ts";
import { transition } from "../rules/character.ts";

const pending = new Map<string, Promise<void>>();
export const queueCharacterUpdate = (actor: VilebornActor, operation: () => Promise<void>): Promise<void> => {
  const key = actor.uuid;

  const previous = pending.get(key) ?? Promise.resolve();

  const next = previous
    .catch(() => undefined)
    .then(async () => {
      if (!actor.isOwner) throw new Error("VILEBORN.Error.Permission");

      await operation();
    });
  pending.set(key, next);
  const cleanup = () => {
    if (pending.get(key) === next) pending.delete(key);
  };

  void next.then(cleanup, cleanup);

  return next;
};

export const updateCharacter = (actor: VilebornActor, command: CharacterCommand): Promise<void> =>
  queueCharacterUpdate(actor, async () => {
    const before = actor.characterState;
    const after = transition(before, command);
    const patch: Record<string, unknown> = {};

    if (after.approaches !== before.approaches && command.type === "setApproach")
      patch[`system.approaches.${command.approach}`] = after.approaches[command.approach];

    if (
      after.conditions !== before.conditions &&
      (command.type === "sufferCondition" || command.type === "removeCondition")
    )
      patch[`system.conditions.${command.condition}`] = after.conditions[command.condition];

    if (after.personality !== before.personality) patch["system.personality"] = after.personality;
    if (after.training !== before.training) patch["system.training"] = after.training;
    if (after.wounds !== before.wounds) patch["system.wounds"] = after.wounds;
    if (after.outOfPlay !== before.outOfPlay) patch["system.outOfPlay"] = after.outOfPlay;
    if (Object.keys(patch).length) await actor.update(patch);
  });
