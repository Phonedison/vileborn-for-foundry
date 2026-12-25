import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  defaultBackgrounds,
  duplicateItem,
  isAppliedItem,
  matchesPower,
  planBackground,
  type BackgroundChoice,
  type BackgroundItem,
} from "../src/rules/backgrounds.ts";
import { createCharacterState } from "../src/rules/character.ts";
import { buildPlan, type RollRequest } from "../src/rules/dice/engine.ts";

const fixtures = (): BackgroundItem[] => [
  {
    id: "o",
    type: "origin",
    name: "Origin",
    system: {
      slug: "test-origin",
      approachImprovements: ["reason", "precision"],
      personalityOptions: ["Studious"],
      trainingOptions: ["Craft"],
      abilityReferences: ["test-ability"],
    },
  },
  { id: "a", type: "ability", name: "Ability", system: { slug: "test-ability", originReference: "test-origin" } },
  {
    id: "h",
    type: "heritage",
    name: "Heritage",
    system: {
      slug: "test-heritage",
      approachImprovements: ["reason", "will"],
      impulse: "An impulse",
      personalityOptions: ["Reserved"],
      trainingOptions: ["Occult"],
      giftReferences: ["test-gift"],
    },
  },
  { id: "g", type: "gift", name: "Gift", system: { slug: "test-gift", heritageReference: "test-heritage" } },
];
const origin: BackgroundChoice = { itemId: "o", powerId: "a", personality: "Studious", training: "Craft" };
const heritage: BackgroundChoice = { itemId: "h", powerId: "g", personality: "Reserved", training: "Occult" };
const request: RollRequest = {
  kind: "test",
  approach: "reason",
  difficulty: 5,
  personality: true,
  training: true,
  modifier: 0,
  advantages: 0,
  disadvantages: 0,
  darkness: 6,
  objective: "",
};

test("background defaults start with independent blank application records", () => {
  const a = createCharacterState(),
    b = createCharacterState();
  assert.deepEqual(a.backgrounds, defaultBackgrounds());
  a.backgrounds.origin.name = "Changed";
  assert.equal(a.backgrounds.heritage.name, "");
  assert.equal(b.backgrounds.origin.name, "");
});

test("origin and heritage add two die steps each, including overlap to d10, without mutation", () => {
  const state = createCharacterState();
  const first = planBackground(state, fixtures(), origin);
  assert.equal(first.approaches.reason, 8);
  assert.equal(first.approaches.precision, 8);
  const next = planBackground(first, fixtures(), heritage);
  assert.deepEqual(next.approaches, { strength: 6, will: 8, influence: 6, reason: 10, precision: 8, subterfuge: 6 });
  assert.deepEqual(next.personality, ["Studious", "Reserved"]);
  assert.deepEqual(next.training, ["Craft", "Occult"]);
  assert.equal(next.backgrounds.heritage.impulse, "An impulse");
  assert.equal(next.backgrounds.origin.powerId, "a");
  assert.equal(next.backgrounds.heritage.powerId, "g");
  assert.equal(state.approaches.reason, 6);
  assert.equal(state.backgrounds.origin.itemId, "");
  assert.equal(first.approaches.reason, 8);
});

test("starting traits allow custom text, preserve prior traits and feed the dice engine", () => {
  const state = createCharacterState();
  state.personality = ["Existing"];
  const next = planBackground(state, fixtures(), { ...origin, personality: "  Custom  ", training: "Own training" });
  assert.deepEqual(next.personality, ["Existing", "Custom"]);
  assert.deepEqual(next.training, ["Own training"]);
  const roll = buildPlan(next, request);
  assert.equal(roll.faces, 8);
  assert.equal(roll.count, 3);
});

test("applied records prevent reapplication even with different copies and missing documents", () => {
  const items = fixtures();
  const state = planBackground(createCharacterState(), items, origin);
  const replacement = { ...items[0]!, id: "another" };
  assert.throws(
    () => planBackground(state, [replacement, items[1]!], { ...origin, itemId: replacement.id }),
    /AlreadyApplied/
  );
  assert.equal(isAppliedItem(state.backgrounds, "o"), true);
  assert.equal(isAppliedItem(state.backgrounds, "a"), true);
  assert.equal(isAppliedItem(state.backgrounds, "h"), false);
  assert.equal(isAppliedItem(state.backgrounds, ""), false);
  assert.equal(state.backgrounds.origin.name, "Origin");
});

test("power references require correct category, nonempty stable slugs and reciprocal relationship", () => {
  const [o, a, h, g] = fixtures();
  assert.equal(matchesPower(o!, a!), true);
  assert.equal(matchesPower(h!, g!), true);
  assert.equal(matchesPower(o!, g!), false);
  assert.equal(matchesPower(o!, { ...a!, system: { slug: "test-ability", originReference: "wrong" } }), false);
  assert.equal(matchesPower(o!, { ...a!, system: { slug: "missing", originReference: "test-origin" } }), false);
  assert.equal(matchesPower({ ...o!, system: { slug: "", abilityReferences: ["test-ability"] } }, a!), false);
  assert.equal(matchesPower(o!, { ...a!, id: null }), false);
  assert.throws(() => planBackground(createCharacterState(), fixtures(), { ...origin, powerId: "g" }), /InvalidPower/);
  assert.throws(
    () => planBackground(createCharacterState(), fixtures(), { ...origin, powerId: "missing" }),
    /InvalidPower/
  );
});

test("invalid drafts, capped dice and missing impulses reject the entire application", () => {
  const state = createCharacterState();
  for (const improvements of [
    [],
    ["reason"],
    ["reason", "reason"],
    ["reason", "unknown"],
    ["reason", "precision", "will"],
  ]) {
    const items = fixtures();
    items[0]!.system = { ...items[0]!.system, approachImprovements: improvements };
    assert.throws(() => planBackground(state, items, origin), /InvalidImprovements/);
  }
  const items = fixtures();
  items[2]!.system = { ...items[2]!.system, impulse: " " };
  assert.throws(() => planBackground(state, items, heritage), /MissingImpulse/);
  const capped = createCharacterState();
  capped.approaches.precision = 10;
  assert.throws(() => planBackground(capped, fixtures(), origin), /ApproachLimit/);
  assert.equal(capped.approaches.reason, 6);
  assert.deepEqual(capped.backgrounds, defaultBackgrounds());
  assert.throws(() => planBackground(state, fixtures(), { ...origin, itemId: "a" }), /InvalidSelection/);
});

test("blank or repeated traits are rejected before any benefits are applied", () => {
  const state = createCharacterState();
  state.training = ["Craft"];
  assert.throws(() => planBackground(state, fixtures(), origin), /InvalidTraits/);
  assert.throws(
    () => planBackground(state, fixtures(), { ...origin, personality: " ", training: "New" }),
    /InvalidTraits/
  );
  assert.equal(state.approaches.reason, 6);
  assert.deepEqual(state.personality, []);
});

test("embedded duplicate checks are language independent and scoped to the item type", () => {
  const items = fixtures();
  assert.equal(duplicateItem(items, { ...items[0]!, name: "Origem traduzida", id: "other" }), true);
  assert.equal(duplicateItem(items, { ...items[0]!, type: "gift" }), false);
  const draft = { id: "draft", name: "Draft", type: "origin", system: { slug: "" } };
  assert.equal(duplicateItem([draft], { ...draft, id: "different" }), true);
  assert.equal(duplicateItem([draft], { ...draft, name: "Other" }), false);
});

test("background error and interface labels exist in both supported languages", () => {
  const keys = [
    "Title",
    "CopyHint",
    "Choose",
    "WorldItem",
    "Copy",
    "NoWorldItems",
    "Applied",
    "ChosenPower",
    "MissingAppliedItem",
    "NotApplied",
    "Suggestions",
    "Apply",
    "NoMatchingPower",
    "EmbeddedItems",
    "Empty",
    "ConfirmRemove",
    "ConfirmApply",
    "InvalidSelection",
    "AlreadyApplied",
    "InvalidImprovements",
    "InvalidPower",
    "InvalidTraits",
    "MissingImpulse",
    "ApproachLimit",
    "DuplicateItem",
    "AppliedItemLocked",
  ];
  for (const file of ["en", "pt-BR"]) {
    const labels = JSON.parse(readFileSync(new URL(`../public/lang/${file}.json`, import.meta.url), "utf8")).VILEBORN
      .Background;
    for (const key of keys) assert.ok(typeof labels[key] === "string" && labels[key].trim());
  }
});
