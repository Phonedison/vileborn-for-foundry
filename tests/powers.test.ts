import assert from "node:assert/strict";
import test from "node:test";
import type { VilebornActor } from "../src/documents/actor.ts";
import { createCharacterState, type CharacterState } from "../src/rules/character.ts";
import { canCreateCharacter } from "../src/rules/creation.ts";
import { buildPlan, eligibleRerolls, resolveRoll, type RollRequest } from "../src/rules/dice/engine.ts";
import {
  defaultPowerState,
  heritageThreshold,
  impulseDifficulty,
  learnedPowers,
  planHeritageExploration,
  planPowerUse,
  planSessionReset,
  planYieldImpulse,
  validHeritageMarks,
  validPowerIds,
  validateImpulseResistance,
} from "../src/rules/powers.ts";
import { updateCharacter } from "../src/services/character-service.ts";
import {
  commitPowerAction,
  previewPowerAction,
  reserveHeritageRoll,
  snapshotImpulseRoll,
} from "../src/services/power-service.ts";
import { executeRoll } from "../src/services/roll-service.ts";

const startingItems = () => [
  {
    id: "a",
    type: "ability",
    name: "Skill",
    system: { description: "<p>Benefit</p>", frequency: { mode: "once-per-session" } },
  },
  { id: "g", type: "gift", name: "Gift", system: { sideEffect: "Suffer fear", frequency: { mode: "until-unmarked" } } },
  { id: "other", type: "gift", name: "Candidate", system: { frequency: { mode: "until-unmarked" } } },
];

const configured = (): CharacterState => {
  const state = createCharacterState();
  state.backgrounds.origin = { itemId: "o", name: "Origin", powerId: "a", powerName: "Skill", impulse: "" };
  state.backgrounds.heritage = {
    itemId: "h",
    name: "Heritage",
    powerId: "g",
    powerName: "Gift",
    impulse: "Test impulse",
  };
  return state;
};

const roll = (changes: Partial<RollRequest> = {}): RollRequest => ({
  kind: "dark",
  approach: "reason",
  difficulty: 6,
  personality: false,
  training: false,
  modifier: 0,
  advantages: 0,
  disadvantages: 0,
  darkness: 9,
  objective: "test",
  heritage: true,
  ...changes,
});

const fakeActor = (isOwner = true) => {
  const state = configured(),
    docs = startingItems(),
    patches: Record<string, unknown>[] = [];
  const fake = {
    uuid: "Actor.powers-test",
    isOwner,
    get characterState() {
      return structuredClone(state);
    },
    items: { contents: docs },
    async update(patch: Record<string, unknown>) {
      patches.push(structuredClone(patch));
      for (const [key, value] of Object.entries(patch)) {
        const parts = key.split(".").slice(1);
        let cursor = state as unknown as Record<string, unknown>;
        for (const part of parts.slice(0, -1)) cursor = cursor[part] as Record<string, unknown>;
        cursor[parts.at(-1)!] = structuredClone(value);
      }
    },
  };
  return { actor: fake as unknown as VilebornActor, state, docs, patches, fake };
};

test("power state defaults are independent and reject invalid marks and duplicate IDs", () => {
  const a = defaultPowerState(),
    b = defaultPowerState();
  a.markedGifts.push("g");
  assert.deepEqual(b, { heritageMarks: 0, markedGifts: [], usedAbilities: [] });

  for (const n of [0, 1, 2, 3]) assert.equal(validHeritageMarks(n), true);
  for (const n of [-1, 4, 1.5, NaN, "1", null]) assert.equal(validHeritageMarks(n), false);
  for (const ids of [[], ["g", "a"]]) assert.equal(validPowerIds(ids), true);
  for (const ids of [["g", "g"], [""], [" g"], [1], null]) assert.equal(validPowerIds(ids), false);

  const fresh = createCharacterState();

  fresh.powers.heritageMarks = 1;

  assert.equal(canCreateCharacter(fresh, 0), false);
});

test("heritage spends at most three marks and intensity follows 9/6/3", () => {
  const state = configured();
  const first = planHeritageExploration(state);

  assert.deepEqual(first, { powers: { ...state.powers, heritageMarks: 1 }, threshold: 9 });
  assert.equal(state.powers.heritageMarks, 0);
  state.powers = first.powers;

  const second = planHeritageExploration(state);
  assert.equal(second.threshold, 6);

  state.powers = second.powers;
  const third = planHeritageExploration(state);
  assert.equal(third.threshold, 3);

  state.powers = third.powers;
  assert.throws(() => planHeritageExploration(state), /HeritageFull/);
  assert.throws(() => heritageThreshold(0), /InvalidState/);
  assert.throws(() => planHeritageExploration(createCharacterState()), /NoHeritage/);
  assert.throws(() => planHeritageExploration({ ...state, outOfPlay: true }), /OutOfPlay/);
});

test("only selected learned powers may be activated; gift marks are individual", () => {
  const state = configured(),
    other = configured(),
    docs = startingItems();
  assert.deepEqual(
    learnedPowers(state, docs).map((p) => p.id),
    ["a", "g"]
  );
  assert.throws(() => planPowerUse(state, docs, "other"), /NotLearned/);
  const use = planPowerUse(state, docs, "g");
  assert.equal(use.power.sideEffect, "Suffer fear");
  assert.deepEqual(use.powers.markedGifts, ["g"]);
  assert.deepEqual(state.powers.markedGifts, []);
  assert.deepEqual(other.powers.markedGifts, []);
  state.powers = use.powers;
  assert.throws(() => planPowerUse(state, docs, "g"), /Unavailable/);
  assert.throws(() => planPowerUse({ ...state, outOfPlay: true }, docs, "a"), /OutOfPlay/);
  assert.throws(
    () =>
      planPowerUse(
        state,
        docs.filter((p) => p.id !== "a"),
        "a"
      ),
    /NotLearned/
  );
  assert.equal(impulseDifficulty(state.powers), 1);
});

test("ability frequency distinguishes unlimited, custom and once per session", () => {
  const state = configured(),
    docs = startingItems();

  const ability = docs[0]!;

  for (const mode of ["unspecified", "custom"]) {
    ability.system.frequency.mode = mode;
    assert.equal(planPowerUse(state, docs, "a").powers, state.powers);
  }

  ability.system.frequency.mode = "invalid";
  assert.throws(() => planPowerUse(state, docs, "a"), /Unavailable/);

  ability.system.frequency.mode = "once-per-session";
  state.powers = planPowerUse(state, docs, "a").powers;

  assert.deepEqual(state.powers.usedAbilities, ["a"]);
  assert.throws(() => planPowerUse(state, docs, "a"), /Unavailable/);
  assert.equal(impulseDifficulty(state.powers), 0);
  assert.throws(() => planSessionReset(state, false), /Permission/);

  state.powers.markedGifts.push("g");
  state.powers.heritageMarks = 2;
  assert.deepEqual(planSessionReset(state, true), { heritageMarks: 2, markedGifts: ["g"], usedAbilities: [] });
});

test("yielding clears heritage and all gift marks only, including missing gift IDs", () => {
  const state = configured();

  state.powers = { heritageMarks: 2, markedGifts: ["g", "deleted-gift"], usedAbilities: ["a"] };
  state.conditions.fear = true;
  state.wounds.push("Wound");

  const before = structuredClone(state);

  assert.equal(validateImpulseResistance(state), 4);
  assert.deepEqual(planYieldImpulse(state), { heritageMarks: 0, markedGifts: [], usedAbilities: ["a"] });
  assert.deepEqual(state, before);
});

test("heritage d12 contributes to the highest result but ordinary dark rolls are unchanged", () => {
  const state = configured();

  state.powers.heritageMarks = 1;

  const plan = buildPlan(state, roll());
  const outcome = resolveRoll(plan, [2], 10);

  assert.equal(outcome.kept.index, 1);
  assert.equal(outcome.kept.natural, 10);
  assert.equal(outcome.successes, 1);
  assert.equal(outcome.setbacks, 0);
  assert.equal(outcome.darknessSetbacks, 1);

  const ordinary = resolveRoll(buildPlan(state, roll({ heritage: false })), [2], 10);

  assert.equal(ordinary.successes, 0);
  assert.equal(ordinary.totalSetbacks, 2);
});

test("heritage modifiers apply to the d12 as a character die; natural threshold is inclusive", () => {
  const state = configured();

  state.powers.heritageMarks = 2;

  const plan = buildPlan(state, roll({ darkness: 6, modifier: 1, difficulty: 7 }));

  const outcome = resolveRoll(plan, [1], 6);

  assert.equal(outcome.kept.adjusted, 7);
  assert.equal(outcome.successes, 1);
  assert.equal(outcome.setbacks, 1);
  assert.equal(outcome.darknessSetbacks, 1);
  assert.equal(outcome.totalSetbacks, 2);

  assert.throws(() => buildPlan(state, roll({ darkness: 9 })), /heritage exploration/);
  assert.throws(() => buildPlan(state, roll({ kind: "test", darkness: 6 })), /heritage exploration/);
});

test("heritage d12 is rolled once, visible for reroll choice and cannot be rerolled", async () => {
  const state = configured();

  state.powers.heritageMarks = 1;

  const plan = buildPlan(state, roll({ advantages: 1 }));

  assert.deepEqual(eligibleRerolls(plan, [2]), [0]);
  assert.throws(() => resolveRoll(plan, [2], 10, { index: 1, before: 10, after: 12 }), /Invalid reroll/);

  const calls: number[] = [];

  const execution = await executeRoll(state, roll({ advantages: 1 }), {
    async roll(faces, count) {
      assert.equal(count, 1);
      calls.push(faces);
      return { values: [faces === 12 ? 10 : calls.length === 1 ? 2 : 6], record: faces };
    },

    async chooseReroll(_plan, _values, eligible, heritageDie) {
      assert.deepEqual(eligible, [0]);
      assert.equal(heritageDie, 10);
      return 0;
    },
  });
  assert.deepEqual(calls, [6, 12, 6]);
  assert.equal(execution.outcome.kept.natural, 10);
});

test("impulse resistance is a Will reaction with total marks and equality succeeds", () => {
  const state = configured();
  state.powers = { heritageMarks: 2, markedGifts: ["g"], usedAbilities: ["a"] };
  state.conditions.exhaustion = true;
  const request = roll({ kind: "reaction", approach: "will", difficulty: 3, heritage: false, impulse: true });
  const plan = buildPlan(state, request);
  assert.equal(plan.count, 1);
  assert.equal(plan.conditionPenalty, 0);
  assert.equal(resolveRoll(plan, [3]).reactionPassed, true);
  assert.equal(resolveRoll(plan, [2]).reactionPassed, false);
  assert.equal(impulseDifficulty(state.powers), 3);
  assert.throws(() => buildPlan(state, { ...request, difficulty: 2 }), /impulse resistance/);
  assert.throws(() => buildPlan(state, { ...request, approach: "reason" }), /impulse resistance/);
});

test("activation writes only power branches and serializes concurrent duplicate use", async () => {
  const { actor, state, patches } = fakeActor();
  const action = { type: "use", itemId: "g" } as const;
  const expected = JSON.stringify(previewPowerAction(actor, action, false));
  const results = await Promise.allSettled([
    commitPowerAction(actor, action, expected, () => false),
    commitPowerAction(actor, action, expected, () => false),
    updateCharacter(actor, { type: "sufferCondition", condition: "fear" }),
  ]);
  assert.deepEqual(
    results.map((r) => r.status),
    ["fulfilled", "rejected", "fulfilled"]
  );
  assert.deepEqual(patches[0], { "system.powers.markedGifts": ["g"] });
  assert.equal(state.conditions.fear, true);
  assert.equal(state.powers.heritageMarks, 0);
});

test("power service rejects stale confirmations, non-owners and lost GM permission", async () => {
  const { actor, state, docs, patches } = fakeActor();
  const action = { type: "use", itemId: "g" } as const;
  const expected = JSON.stringify(previewPowerAction(actor, action, false));
  docs[1]!.name = "Changed";
  await assert.rejects(
    commitPowerAction(actor, action, expected, () => false),
    /Changed/
  );
  const denied = fakeActor(false);
  await assert.rejects(
    commitPowerAction(denied.actor, action, expected, () => false),
    /Permission/
  );
  state.powers.usedAbilities = ["a"];
  const reset = { type: "sessionReset" } as const;
  const resetExpected = JSON.stringify(previewPowerAction(actor, reset, true));
  await assert.rejects(
    commitPowerAction(actor, reset, resetExpected, () => false),
    /Permission/
  );
  assert.deepEqual(patches, []);
  await commitPowerAction(actor, reset, resetExpected, () => true);
  assert.deepEqual(patches, [{ "system.powers.usedAbilities": [] }]);
});

test("heritage reservation validates the roll before writing and rejects stale marks", async () => {
  const { actor, state, patches } = fakeActor();
  await assert.rejects(reserveHeritageRoll(actor, roll({ darkness: 6 }), 0), /Changed/);
  await assert.rejects(reserveHeritageRoll(actor, roll({ advantages: -1 }), 0), /Invalid advantage/);
  assert.deepEqual(patches, []);
  const snapshot = await reserveHeritageRoll(actor, roll(), 0);
  assert.equal(snapshot.powers.heritageMarks, 1);
  assert.deepEqual(patches, [{ "system.powers.heritageMarks": 1 }]);
  await assert.rejects(reserveHeritageRoll(actor, roll(), 0), /Changed/);
  await reserveHeritageRoll(actor, roll({ darkness: 6 }), 1);
  await reserveHeritageRoll(actor, roll({ darkness: 3 }), 2);
  assert.equal(state.powers.heritageMarks, 3);
  await assert.rejects(reserveHeritageRoll(actor, roll({ darkness: 3 }), 3), /HeritageFull/);
});

test("resistance snapshot does not write and stale difficulty or power state is rejected", async () => {
  const { actor, state, patches } = fakeActor();
  state.powers.heritageMarks = 1;
  state.powers.markedGifts = ["g"];
  const request = roll({ kind: "reaction", approach: "will", difficulty: 2, heritage: false, impulse: true });
  const expected = JSON.stringify(state.powers);
  const snapshot = await snapshotImpulseRoll(actor, request, expected);
  assert.deepEqual(snapshot.powers, state.powers);
  assert.deepEqual(patches, []);
  state.powers.heritageMarks = 2;
  await assert.rejects(snapshotImpulseRoll(actor, request, expected), /Changed/);
  await assert.rejects(snapshotImpulseRoll(actor, request, JSON.stringify(state.powers)), /Changed/);
});

test("yield action writes both mark branches in one update and preserves spent abilities", async () => {
  const { actor, state, patches } = fakeActor();
  state.powers = { heritageMarks: 3, markedGifts: ["g"], usedAbilities: ["a"] };
  const action = { type: "yield" } as const;
  const expected = JSON.stringify(previewPowerAction(actor, action, false));
  await commitPowerAction(actor, action, expected, () => false);
  assert.deepEqual(patches, [{ "system.powers.heritageMarks": 0, "system.powers.markedGifts": [] }]);
  assert.deepEqual(state.powers.usedAbilities, ["a"]);
  assert.equal(impulseDifficulty(state.powers), 0);
});
