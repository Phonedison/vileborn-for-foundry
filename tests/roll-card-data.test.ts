import assert from "node:assert/strict";
import test from "node:test";
import { parseRollCardData, type RollCardData } from "../src/chat/roll-card-data.ts";
import { createCharacterState } from "../src/rules/character.ts";
import { buildPlan, resolveRoll, selectKept, type RollRequest } from "../src/rules/dice/engine.ts";
import { applyBondToOutcome } from "../src/rules/social.ts";

const request: RollRequest = {
  kind: "test",
  approach: "strength",
  difficulty: 5,
  personality: true,
  training: true,
  modifier: 0,
  advantages: 0,
  disadvantages: 0,
  darkness: 6,
  objective: "Test",
};
const card = (changes: Partial<RollRequest> = {}, original = [1, 5, 6], dark: number | null = null): RollCardData => {
  const state = createCharacterState();
  state.progression.stage = 3;
  state.personality = ["Brave"];
  state.training = ["Craft"];
  const plan = buildPlan(state, { ...request, ...changes });
  return {
    version: 1,
    actorUuid: "Actor.test",
    actorName: "Test",
    plan,
    outcome: resolveRoll(plan, original, dark),
    original,
  };
};

test("roll card validates ordinary, reaction, dark and challenge table rolls", () => {
  for (const data of [
    card(),
    card({ kind: "reaction", disadvantages: 1 }, [2, 6]),
    card({ kind: "dark" }, [1, 5, 6], 9),
    card({ kind: "dark", challengeTable: true }, [1, 5, 6], 9),
  ]) {
    assert.deepEqual(parseRollCardData(data), data);
  }
});

test("roll card replays bond substitutions and explicit multi-keep without altering natural dice", () => {
  const data = card();
  data.outcome = applyBondToOutcome(data.plan, data.outcome, 0, 8);
  data.outcome = selectKept(data.plan, data.outcome, 3);
  data.bondHistory = [{ supporter: "B", index: 1, before: 1, after: 8 }];
  const parsed = parseRollCardData(data);
  assert.deepEqual(parsed, data);
  assert.deepEqual(parsed?.original, [1, 5, 6]);
  assert.equal(parsed?.outcome.successes, 3);
  assert.equal(parsed?.outcome.setbacks, 1);
  data.bondHistory[0]!.before = 2;
  assert.equal(parseRollCardData(data), null);
});

test("roll card accepts a legacy single kept die with no keep limit or keptDice", () => {
  const data = card();
  delete data.plan.keepLimit;
  data.outcome = resolveRoll(data.plan, data.original);
  delete data.outcome.keptDice;
  const parsed = parseRollCardData(data);
  assert.equal(parsed?.outcome.successes, 1);
  assert.equal(parsed?.outcome.keptDice?.length, 1);
});

test("roll card validates a mandatory reroll and rejects a changed reroll history", () => {
  const data = card();
  data.plan = { ...data.plan, disadvantages: 1, edge: "disadvantage" };
  data.outcome = resolveRoll(data.plan, data.original, null, { index: 2, before: 6, after: 2 });
  assert.deepEqual(parseRollCardData(data), data);
  data.outcome.reroll!.before = 5;
  assert.equal(parseRollCardData(data), null);
});

test("roll card rejects null, malformed and inconsistent persisted values", () => {
  const valid = card();
  for (const value of [
    null,
    {},
    { ...valid, plan: null },
    { ...valid, outcome: {} },
    { ...valid, original: [0, 5, 6] },
    { ...valid, plan: { ...valid.plan, count: 1000000 } },
    { ...valid, outcome: { ...valid.outcome, successes: 3 } },
    { ...valid, outcome: { ...valid.outcome, kept: { index: 0, natural: 1, adjusted: 999 } } },
    { ...valid, outcome: { ...valid.outcome, dice: [] } },
    { ...valid, bondHistory: Array(100).fill({}) },
  ]) {
    assert.equal(parseRollCardData(value), null);
  }
});

test("roll card strips unexpected template context fields", () => {
  const data = card();
  const parsed = parseRollCardData({
    ...data,
    plan: { ...data.plan, actorName: "Injected" },
    outcome: { ...data.outcome, kindLabel: "Injected" },
  });
  assert.deepEqual(parsed, data);
  assert.equal(Object.hasOwn(parsed!.plan, "actorName"), false);
  assert.equal(Object.hasOwn(parsed!.outcome, "kindLabel"), false);
});

test("roll card preserves heritage exploration and impulse reactions", () => {
  const state = createCharacterState();
  state.backgrounds.heritage = { itemId: "h", name: "H", powerId: "g", powerName: "G", impulse: "Impulse" };
  state.powers.heritageMarks = 2;
  state.progression.stage = 2;
  const plan = buildPlan(state, { ...request, kind: "dark", heritage: true });
  const data: RollCardData = {
    version: 1,
    actorUuid: "Actor.test",
    actorName: "Test",
    plan,
    original: [3],
    outcome: resolveRoll(plan, [3], 10),
  };
  assert.equal(parseRollCardData(data)?.outcome.kept.natural, 10);
  assert.equal(parseRollCardData(data)?.outcome.darknessSetbacks, 1);
  const impulse = buildPlan(state, { ...request, kind: "reaction", approach: "will", difficulty: 2, impulse: true });
  const reaction = { ...data, plan: impulse, original: [2], outcome: resolveRoll(impulse, [2]) };
  assert.deepEqual(parseRollCardData(reaction), reaction);
});

test("roll card accepts sequential legal bonds with negative adjusted results", () => {
  const data = card({ modifier: -3 });
  data.outcome = applyBondToOutcome(data.plan, data.outcome, 0, 4);
  data.outcome = applyBondToOutcome(data.plan, data.outcome, 0, 9);
  data.bondHistory = [
    { supporter: "A", index: 1, before: -2, after: 4 },
    { supporter: "B", index: 1, before: 4, after: 9 },
  ];
  assert.deepEqual(parseRollCardData(data), data);
  assert.equal(parseRollCardData({ ...data, bondHistory: data.bondHistory.slice(1) }), null);
});
