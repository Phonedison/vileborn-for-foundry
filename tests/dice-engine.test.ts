import assert from "node:assert/strict";
import test from "node:test";
import { createCharacterState } from "../src/rules/character.ts";
import type { RollRequest } from "../src/rules/dice/engine.ts";
import {
  buildPlan,
  compareHighs,
  eligibleRerolls,
  resolveEdge,
  resolveRoll,
} from "../src/rules/dice/engine.ts";

const request = (overrides: Partial<RollRequest> = {}): RollRequest => ({
  kind: "test",
  approach: "strength",
  difficulty: 5,
  personality: true,
  training: true,
  modifier: 0,
  advantages: 0,
  disadvantages: 0,
  darkness: 6,
  objective: "",
  ...overrides,
});

const character = () => ({
  ...createCharacterState(),
  approaches: { ...createCharacterState().approaches, strength: 8 as const },
  personality: ["Brave", "Kind"],
  training: ["Fencing", "Riding"],
});

const plan = (overrides: Partial<RollRequest> = {}) =>
  buildPlan(character(), request(overrides));

test("pool includes each relevant trait category only once", () => {
  assert.equal(plan().count, 3);
  assert.equal(plan({ training: false }).count, 2);
  assert.equal(plan({ training: false, personality: false }).count, 1);
});

test("empty trait categories do not grant dice", () =>
  assert.equal(buildPlan(createCharacterState(), request()).count, 1));

test("shame and fear block the corresponding dice", () => {
  const state = character();
  state.conditions.shame = true;
  state.conditions.fear = true;
  assert.equal(buildPlan(state, request()).count, 1);
});

test("out-of-play characters cannot roll", () =>
  assert.throws(
    () => buildPlan({ ...character(), outOfPlay: true }, request()),
    /Out of play/,
  ));

test("above, equal and below difficulty use highest result, never sum", () => {
  for (const [dice, expected] of [
    [
      [1, 3, 7],
      [1, 0],
    ],
    [
      [1, 2, 5],
      [1, 1],
    ],
    [
      [3, 4, 4],
      [0, 1],
    ],
  ] as const) {
    const r = resolveRoll(plan(), dice);
    assert.deepEqual([r.successes, r.setbacks], expected);
  }
});

test("modifiers affect each die without clamping", () => {
  const r = resolveRoll(plan({ modifier: 3 }), [1, 4, 8]);
  assert.deepEqual(
    r.dice.map((d) => d.adjusted),
    [4, 7, 11],
  );
});

test("penalties stack with manual modifiers on tests", () => {
  const state = character();
  state.conditions.exhaustion = true;
  const p = buildPlan(state, request({ modifier: 2 }));
  assert.equal(p.conditionPenalty, -1);
  assert.equal(p.totalModifier, 1);
});

test("sources cancel and multiple sources do not stack", () => {
  assert.equal(resolveEdge(2, 2), "neutral");
  assert.equal(resolveEdge(3, 2), "advantage");
  assert.equal(resolveEdge(1, 2), "disadvantage");
  assert.equal(plan({ advantages: 5 }).count, 3);
  assert.throws(() => resolveEdge(-1, 0));
});

test("advantage can reroll a setback including equality, or decline", () => {
  const p = plan({ advantages: 2 });
  assert.deepEqual(eligibleRerolls(p, [2, 5, 7]), [0, 1]);
  assert.equal(resolveRoll(p, [2, 5, 7]).kept.natural, 7);
  assert.equal(
    resolveRoll(p, [2, 5, 7], null, { index: 0, before: 2, after: 8 }).kept
      .natural,
    8,
  );
});

test("disadvantage requires reroll of one success including equality", () => {
  const p = plan({ disadvantages: 1 });
  assert.deepEqual(eligibleRerolls(p, [3, 5, 7]), [1, 2]);
  assert.throws(() => resolveRoll(p, [3, 5, 7]), /Mandatory/);
  const r = resolveRoll(p, [3, 5, 7], null, { index: 2, before: 7, after: 1 });
  assert.equal(r.kept.natural, 5);
  assert.equal(r.setbacks, 1);
});

test("no eligible disadvantage dice means no reroll", () =>
  assert.equal(resolveRoll(plan({ disadvantages: 1 }), [1, 2, 3]).setbacks, 1));

test("reroll cannot target an ineligible die or falsify original", () => {
  const p = plan({ advantages: 1 });
  assert.throws(() =>
    resolveRoll(p, [1, 5, 8], null, { index: 2, before: 8, after: 7 }),
  );
  assert.throws(() =>
    resolveRoll(p, [1, 5, 8], null, { index: 0, before: 2, after: 7 }),
  );
});

test("eligibility uses adjusted results", () =>
  assert.deepEqual(
    eligibleRerolls(plan({ advantages: 1, modifier: 1 }), [4, 5, 1]),
    [0, 2],
  ));

test("reaction uses one die and equality avoids effect without setback", () => {
  const p = plan({ kind: "reaction" });
  assert.equal(p.count, 1);
  const r = resolveRoll(p, [5]);
  assert.equal(r.reactionPassed, true);
  assert.equal(r.setbacks, 0);
  assert.equal(r.successes, 0);
});

test("reactions keep high or low with advantage or disadvantage", () => {
  assert.equal(
    resolveRoll(plan({ kind: "reaction", advantages: 1 }), [2, 6])
      .reactionPassed,
    true,
  );
  assert.equal(
    resolveRoll(plan({ kind: "reaction", disadvantages: 1 }), [2, 6])
      .reactionPassed,
    false,
  );
});

test("reaction excludes trait dice and test-only condition penalties", () => {
  const state = character();
  state.conditions.exhaustion = true;
  const p = buildPlan(state, request({ kind: "reaction", modifier: 1 }));
  assert.equal(p.totalModifier, 1);
  assert.equal(p.personality, false);
  assert.equal(p.training, false);
  assert.deepEqual(eligibleRerolls(p, [4]), []);
});

test("dark d12 adds setback but never a success", () => {
  const r = resolveRoll(plan({ kind: "dark" }), [1, 2, 3], 12);
  assert.equal(r.successes, 0);
  assert.equal(r.totalSetbacks, 2);
});

test("darkness thresholds are inclusive and use natural d12", () => {
  for (const threshold of [3, 6, 9] as const) {
    const p = plan({ kind: "dark", darkness: threshold, modifier: 2 });
    assert.equal(resolveRoll(p, [1, 2, 3], threshold).darknessSetbacks, 1);
    assert.equal(resolveRoll(p, [1, 2, 3], threshold - 1).darknessSetbacks, 0);
  }
});

test("reject missing or unexpected d12 and malformed dice", () => {
  assert.throws(() => resolveRoll(plan({ kind: "dark" }), [1, 2, 3]));
  assert.throws(() => resolveRoll(plan(), [1, 2, 3], 6));
  assert.throws(() => resolveRoll(plan(), [1, 2, 9]));
  assert.throws(() => resolveRoll(plan(), [1, 2]));
});

test("difficulty may be above base range after adjustments", () =>
  assert.equal(
    resolveRoll(plan({ difficulty: 9, modifier: 1 }), [1, 2, 8]).successes,
    1,
  ));

test("opposition reports all equal highest results, not an arbitrary winner", () => {
  assert.deepEqual(compareHighs([3, 7, 5, 7]), [1, 3]);
  assert.deepEqual(compareHighs([3, 8]), [1]);
});

test("engine rejects malformed traits and unsafe adjusted dice", () => {
  assert.throws(() => plan({ personality: "false" as unknown as boolean }));
  assert.throws(() => plan({ objective: 4 as unknown as string }));
  assert.throws(() => plan({ modifier: Number.MAX_SAFE_INTEGER }));
});
