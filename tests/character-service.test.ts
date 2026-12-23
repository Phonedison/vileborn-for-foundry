import assert from "node:assert/strict";
import { test } from "node:test";
import type { VilebornActor } from "../src/documents/actor.ts";
import { createCharacterState } from "../src/rules/character.ts";
import { updateCharacter } from "../src/services/character-service.ts";

const fakeActor = (isOwner = true) => {
  const state = createCharacterState();

  const patches: Record<string, unknown>[] = [];

  const fake = {
    uuid: "Actor.test",
    isOwner,
    get characterState() {
      return structuredClone(state);
    },
    async update(patch: Record<string, unknown>) {
      patches.push(patch);
      if ("system.conditions.fear" in patch)
        state.conditions.fear = Boolean(patch["system.conditions.fear"]);
      if ("system.wounds" in patch)
        state.wounds = patch["system.wounds"] as string[];
    },
  };

  return { actor: fake as unknown as VilebornActor, state, patches };
};

test("service serializes condition updates and patches only changed branches", async () => {
  const { actor, state, patches } = fakeActor();
  await Promise.all([
    updateCharacter(actor, { type: "sufferCondition", condition: "fear" }),
    updateCharacter(actor, { type: "sufferCondition", condition: "fear" }),
  ]);
  assert.equal(state.conditions.fear, true);
  assert.equal(state.wounds.length, 1);
  assert.deepEqual(patches, [
    { "system.conditions.fear": true },
    { "system.wounds": [""] },
  ]);
});

test("service rejects unauthorized mutation", async () => {
  const { actor, patches } = fakeActor(false);
  await assert.rejects(
    updateCharacter(actor, { type: "sufferCondition", condition: "fear" }),
    /Permission/,
  );
  assert.equal(patches.length, 0);
});
