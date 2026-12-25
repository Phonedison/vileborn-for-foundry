import type Item from "@client/documents/item.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import type { VilebornActor } from "../src/documents/actor.ts";
import { createCharacterState } from "../src/rules/character.ts";
import { canCreateCharacter, planCreation, type CreationChoice } from "../src/rules/creation.ts";
import { completeCreation, previewCreation } from "../src/services/creation-service.ts";

const choice: CreationChoice = {
  name: " New character ",
  distinguishingMark: " scar ",
  pastEvent: " past ",
  origin: { itemId: "o", powerId: "a", personality: "Brave", training: "Craft" },
  heritage: { itemId: "h", powerId: "g", personality: "Quiet", training: "Lore" },
};
const definitions = [
  {
    id: "o",
    type: "origin",
    name: "Origin",
    system: { slug: "origin", approachImprovements: ["reason", "precision"], abilityReferences: ["ability"] },
  },
  { id: "a", type: "ability", name: "Ability", system: { slug: "ability", originReference: "origin" } },
  {
    id: "h",
    type: "heritage",
    name: "Heritage",
    system: {
      slug: "heritage",
      approachImprovements: ["reason", "will"],
      giftReferences: ["gift"],
      impulse: "Impulse",
    },
  },
  { id: "g", type: "gift", name: "Gift", system: { slug: "gift", heritageReference: "heritage" } },
];

test("creation previews both backgrounds without changing input", () => {
  const state = createCharacterState(),
    before = structuredClone(state);
  const plan = planCreation(state, 0, definitions, choice);
  assert.equal(plan.next.approaches.reason, 10);
  assert.equal(plan.next.approaches.precision, 8);
  assert.equal(plan.next.approaches.will, 8);
  assert.deepEqual(plan.next.personality, ["Brave", "Quiet"]);
  assert.deepEqual(plan.next.training, ["Craft", "Lore"]);
  assert.equal(plan.next.backgrounds.heritage.impulse, "Impulse");
  assert.equal(plan.name, "New character");
  assert.deepEqual(state, before);
});

test("creation refuses existing characters, embedded items and injuries", () => {
  const state = createCharacterState();
  assert.equal(canCreateCharacter(state, 0), true);
  assert.equal(canCreateCharacter(state, 1), false);
  state.approaches.reason = 8;
  assert.equal(canCreateCharacter(state, 0), false);
  state.approaches.reason = 6;
  state.conditions.fear = true;
  assert.equal(canCreateCharacter(state, 0), false);
  assert.throws(() => planCreation(state, 0, definitions, choice), /NotFresh/);
});

test("creation rejects invalid second background before writing anything", () => {
  const state = createCharacterState();
  assert.throws(
    () => planCreation(state, 0, definitions, { ...choice, heritage: { ...choice.heritage, personality: "Brave" } }),
    /InvalidTraits/
  );
  assert.throws(
    () => planCreation(state, 0, definitions, { ...choice, heritage: { ...choice.heritage, powerId: "a" } }),
    /InvalidSelection/
  );
  assert.throws(() => planCreation(state, 0, definitions, { ...choice, name: " " }), /NameRequired/);
  assert.deepEqual(state, createCharacterState());
});

const fakeActor = (
  fail = false,
  owner = true,
  afterCreate?: (state: ReturnType<typeof createCharacterState>) => void
) => {
  const state = createCharacterState();
  const docs: { id: string; type: string }[] = [];
  const writes: Record<string, unknown>[] = [];
  const source = definitions.map((doc) => ({
    ...doc,
    isOwner: true,
    parent: null,
    toObject: () => ({ ...doc, img: "icons/svg/book.svg" }),
  })) as unknown as Item[];
  const actor = {
    uuid: "Actor.creation-test",
    isOwner: owner,
    get characterState() {
      return structuredClone(state);
    },
    items: { contents: docs, get: (id: string) => docs.find((doc) => doc.id === id) },
    async createEmbeddedDocuments(_type: string, values: { type: string }[]) {
      const created = values.map((doc, i) => ({ ...doc, id: `embedded-${i}` }));
      docs.push(...created);
      afterCreate?.(state);
      return created;
    },
    async deleteEmbeddedDocuments(_type: string, ids: string[]) {
      for (const id of ids) {
        const i = docs.findIndex((doc) => doc.id === id);
        if (i >= 0) docs.splice(i, 1);
      }
    },
    async update(patch: Record<string, unknown>) {
      if (fail) throw new Error("write failed");
      writes.push(patch);
      for (const [key, value] of Object.entries(patch))
        if (key.startsWith("system.")) Object.assign(state, { [key.slice(7)]: structuredClone(value) });
    },
  } as unknown as VilebornActor;
  return { actor, source, state, docs, writes };
};

test("creation commits one actor update with actual embedded IDs and rejects repeat", async () => {
  const { actor, source, state, docs, writes } = fakeActor();
  const expected = JSON.stringify(previewCreation(actor, source, choice));
  const results = await Promise.allSettled([
    completeCreation(actor, () => source, choice, expected),
    completeCreation(actor, () => source, choice, expected),
  ]);
  assert.equal(results[0]!.status, "fulfilled");
  assert.equal(results[1]!.status, "rejected");
  assert.equal(docs.length, 4);
  assert.equal(writes.length, 1);
  assert.equal(state.backgrounds.origin.itemId, "embedded-0");
  assert.equal(state.backgrounds.heritage.powerId, "embedded-3");
  assert.equal(state.approaches.reason, 10);
});

test("creation compensates embedded copies when actor update fails", async () => {
  const { actor, source, state, docs } = fakeActor(true);
  const expected = JSON.stringify(previewCreation(actor, source, choice));
  await assert.rejects(
    completeCreation(actor, () => source, choice, expected),
    /write failed/
  );
  assert.equal(docs.length, 0);
  assert.deepEqual(state, createCharacterState());
});

test("creation refuses stale preview, lost source access and non-owner actor", async () => {
  const { actor, source, docs } = fakeActor();
  const expected = JSON.stringify(previewCreation(actor, source, choice));
  await assert.rejects(
    completeCreation(actor, () => source, { ...choice, name: "Other" }, expected),
    /Changed/
  );
  await assert.rejects(
    completeCreation(actor, () => source.slice(0, 3), choice, expected),
    /InvalidSelection/
  );
  const denied = fakeActor(false, false);
  await assert.rejects(
    completeCreation(denied.actor, () => denied.source, choice, expected),
    /Permission/
  );
  assert.equal(docs.length, 0);
  assert.equal(denied.docs.length, 0);
});

test("creation rejects changed selected artwork or narrative source data after preview", async () => {
  const { actor, source, docs } = fakeActor();
  const expected = JSON.stringify(previewCreation(actor, source, choice));
  const changed = source.map((item, index) =>
    index === 0
      ? ({
          ...item,
          toObject: () => ({ ...item.toObject(), img: "changed.webp" }),
        } as unknown as Item)
      : item
  );
  await assert.rejects(
    completeCreation(actor, () => changed, choice, expected),
    /Changed/
  );
  assert.equal(docs.length, 0);
});

test("creation checks Actor ownership again after asynchronous source discovery", async () => {
  const { actor, source, docs, writes } = fakeActor();
  const expected = JSON.stringify(previewCreation(actor, source, choice));
  await assert.rejects(
    completeCreation(
      actor,
      async () => {
        Object.defineProperty(actor, "isOwner", { value: false });
        return source;
      },
      choice,
      expected
    ),
    /Permission/
  );
  assert.equal(docs.length, 0);
  assert.equal(writes.length, 0);
});

test("creation does not overwrite state changed during embedded creation", async () => {
  const { actor, source, state, docs, writes } = fakeActor(false, true, (state) => {
    state.progression.session = 2;
  });
  const expected = JSON.stringify(previewCreation(actor, source, choice));
  await assert.rejects(
    completeCreation(actor, () => source, choice, expected),
    /Changed/
  );
  assert.equal(docs.length, 0);
  assert.equal(writes.length, 0);
  assert.equal(state.progression.session, 2);
});

test("creation compensates copies when a selected source loses access during creation", async () => {
  let selected: Item[] = [];
  const { actor, source, docs, writes } = fakeActor(false, true, () => {
    Object.defineProperty(selected[0]!, "isOwner", { value: false });
  });
  selected = source;
  const expected = JSON.stringify(previewCreation(actor, source, choice));
  await assert.rejects(
    completeCreation(actor, () => source, choice, expected),
    /InvalidSelection/
  );
  assert.equal(docs.length, 0);
  assert.equal(writes.length, 0);
});
