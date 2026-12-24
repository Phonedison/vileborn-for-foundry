import type Item from "@client/documents/item.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import type { VilebornActor } from "../src/documents/actor.ts";
import { createCharacterState } from "../src/rules/character.ts";
import { applyBackground, copyCharacterItem, removeCharacterItem } from "../src/services/background-service.ts";
import { updateCharacter } from "../src/services/character-service.ts";

const choice = { itemId: "o", powerId: "a", personality: "Studious", training: "Craft" };

const fakeActor = (isOwner = true) => {
  const state = createCharacterState();

  const docs = [
    {
      id: "o",
      type: "origin",
      name: "Origin",
      system: { slug: "origin", approachImprovements: ["reason", "precision"], abilityReferences: ["ability"] },
    },
    { id: "a", type: "ability", name: "Ability", system: { slug: "ability", originReference: "origin" } },
    { id: "draft", type: "gift", name: "Draft", system: {} },
  ];

  const patches: Record<string, unknown>[] = [],
    deleted: string[] = [],
    created: Record<string, unknown>[] = [];

  const fake = {
    uuid: "Actor.background-test",
    isOwner,
    get characterState() {
      return structuredClone(state);
    },
    items: { contents: docs, get: (id: string) => docs.find((item) => item.id === id) },
    async update(patch: Record<string, unknown>) {
      patches.push(patch);
      for (const [key, value] of Object.entries(patch)) {
        const parts = key.split(".").slice(1);
        let cursor = state as unknown as Record<string, unknown>;
        for (const part of parts.slice(0, -1)) cursor = cursor[part] as Record<string, unknown>;
        cursor[parts.at(-1)!] = structuredClone(value);
      }
    },
    async deleteEmbeddedDocuments(_type: string, ids: string[]) {
      deleted.push(...ids);
    },
    async createEmbeddedDocuments(_type: string, data: Record<string, unknown>[]) {
      created.push(...data);
    },
  };

  return { actor: fake as unknown as VilebornActor, patches, state, deleted, created };
};

test("background application writes only affected actor branches in one update", async () => {
  const { actor, patches, state } = fakeActor();
  await applyBackground(actor, choice);
  assert.deepEqual(
    Object.keys(patches[0]!).sort(),
    [
      "system.approaches.precision",
      "system.approaches.reason",
      "system.backgrounds.origin",
      "system.personality",
      "system.training",
    ].sort()
  );
  assert.equal(patches.length, 1);
  assert.equal(state.approaches.reason, 8);
  assert.equal(state.backgrounds.origin.powerId, "a");
  assert.equal(state.conditions.fear, false);
});

test("concurrent local application cannot double grant and shares the character mutation queue", async () => {
  const { actor, patches, state } = fakeActor();
  const [first, second, third] = await Promise.allSettled([
    applyBackground(actor, choice),
    applyBackground(actor, choice),
    updateCharacter(actor, { type: "addTrait", kind: "training", text: "Other" }),
  ]);
  assert.equal(first.status, "fulfilled");
  assert.equal(second.status, "rejected");
  assert.equal(third.status, "fulfilled");
  assert.equal(state.approaches.reason, 8);
  assert.deepEqual(state.training, ["Craft", "Other"]);
  assert.equal(patches.length, 2);
});

test("background mutations reject non-owners and refuse removal of applied items", async () => {
  const denied = fakeActor(false);
  await assert.rejects(applyBackground(denied.actor, choice), /Permission/);
  await assert.rejects(removeCharacterItem(denied.actor, "draft"), /Permission/);

  assert.equal(denied.patches.length, 0);
  assert.equal(denied.deleted.length, 0);

  const { actor, deleted } = fakeActor();
  await applyBackground(actor, choice);
  await assert.rejects(removeCharacterItem(actor, "o"), /AppliedItemLocked/);
  await assert.rejects(removeCharacterItem(actor, "a"), /AppliedItemLocked/);
  await assert.rejects(removeCharacterItem(actor, "missing"), /InvalidSelection/);
  await removeCharacterItem(actor, "draft");
  assert.deepEqual(deleted, ["draft"]);
});

const sourceItem = (overrides: Record<string, unknown> = {}): Item => {
  const definition = {
    _id: "world",
    name: "New Gift",
    type: "gift",
    img: "icons/svg/book.svg",
    system: { slug: "new-gift" },
    ownership: { default: 0 },
    folder: "world-folder",
    effects: [{ name: "Effect" }],
  };
  return {
    id: definition._id,
    ...definition,
    parent: null,
    isOwner: true,
    toObject: () => structuredClone(definition),
    ...overrides,
  } as unknown as Item;
};

test("copy creates an independent embedded definition without source ID, permissions, folder or effects", async () => {
  const { actor, created, patches } = fakeActor();
  await copyCharacterItem(actor, sourceItem());
  assert.deepEqual(created, [
    { name: "New Gift", type: "gift", img: "icons/svg/book.svg", system: { slug: "new-gift" } },
  ]);
  assert.equal(patches.length, 0);
});

test("copy rejects unauthorized actors, unreadable source definitions, embedded sources and duplicates", async () => {
  const denied = fakeActor(false);
  await assert.rejects(copyCharacterItem(denied.actor, sourceItem()), /Permission/);
  const { actor, created } = fakeActor();
  await assert.rejects(copyCharacterItem(actor, sourceItem({ isOwner: false })), /InvalidSelection/);
  await assert.rejects(copyCharacterItem(actor, sourceItem({ parent: {} })), /InvalidSelection/);
  await assert.rejects(copyCharacterItem(actor, sourceItem({ type: "unknown" })), /InvalidSelection/);
  await assert.rejects(
    copyCharacterItem(actor, sourceItem({ type: "origin", system: { slug: "origin" } })),
    /DuplicateItem/
  );
  assert.equal(created.length, 0);
});
