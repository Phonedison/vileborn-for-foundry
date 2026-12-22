import assert from "node:assert/strict";
import { test } from "node:test";
import {
  APPROACHES,
  isApproachDie,
  stepDie,
} from "../src/config/approaches.ts";
import { CONDITIONS } from "../src/config/conditions.ts";
import {
  canAct,
  conditionModifier,
  createCharacterState,
  isFeatureBlocked,
  transition,
} from "../src/rules/character.ts";

test("all approaches start at d6 and conditions are clear", () => {
  const s = createCharacterState();
  assert.ok(APPROACHES.every((id) => s.approaches[id] === 6));
  assert.ok(CONDITIONS.every((id) => !s.conditions[id]));
  assert.ok(canAct(s));
});

test("die steps respect the d6–d10 limits", () => {
  assert.equal(stepDie(6, 1), 8);
  assert.equal(stepDie(8, 1), 10);
  assert.equal(stepDie(10, 1), 10);
  assert.equal(stepDie(6, -1), 6);
  assert.equal(stepDie(10, -1), 8);
  assert.equal(isApproachDie(12), false);
});

test("setting an approach does not mutate source", () => {
  const s = createCharacterState();
  const next = transition(s, {
    type: "setApproach",
    approach: "reason",
    die: 10,
  });
  assert.equal(next.approaches.reason, 10);
  assert.equal(s.approaches.reason, 6);
});

test("traits are trimmed, blank and duplicate input ignored", () => {
  let s = createCharacterState();
  s = transition(s, { type: "addTrait", kind: "personality", text: " Brave " });
  s = transition(s, { type: "addTrait", kind: "personality", text: "Brave" });
  s = transition(s, { type: "addTrait", kind: "personality", text: "  " });
  assert.deepEqual(s.personality, ["Brave"]);
  s = transition(s, { type: "removeTrait", kind: "personality", index: 0 });
  assert.deepEqual(s.personality, []);
});

test("first condition marks it; repeated condition adds a wound without clearing it", () => {
  for (const condition of CONDITIONS) {
    const s = transition(createCharacterState(), {
      type: "sufferCondition",
      condition,
    });
    assert.equal(s.wounds.length, 0);
    const next = transition(s, { type: "sufferCondition", condition });
    assert.equal(next.wounds.length, 1);
    assert.ok(next.conditions[condition]);
    assert.equal(s.wounds.length, 0);
  }
});

test("anxiety and exhaustion modify the correct approaches without changing dice", () => {
  let s = createCharacterState();
  s = transition(s, { type: "sufferCondition", condition: "anxiety" });
  assert.equal(conditionModifier(s, "reason"), -1);
  assert.equal(conditionModifier(s, "strength"), 0);
  s = transition(s, { type: "sufferCondition", condition: "exhaustion" });
  assert.ok(
    APPROACHES.every(
      (id) => conditionModifier(s, id) === -1 && s.approaches[id] === 6,
    ),
  );
  assert.equal(conditionModifier(s, "reason", ["anxiety"]), 0);
});

test("four restrictions and exception for ignored conditions", () => {
  let s = createCharacterState();
  for (const [condition, feature] of [
    ["shame", "personality"],
    ["fear", "training"],
    ["confusion", "motivations"],
    ["anger", "bonds"],
  ] as const) {
    s = transition(s, { type: "sufferCondition", condition });
    assert.ok(isFeatureBlocked(s, feature));
    assert.equal(isFeatureBlocked(s, feature, [condition]), false);
    assert.ok(s.conditions[condition]);
  }
});

test("fourth wound is out of play; fifth does not create a mark", () => {
  let s = createCharacterState();
  for (let i = 0; i < 3; i++)
    s = transition(s, { type: "sufferWound", description: `Wound ${i}` });
  assert.ok(canAct(s));
  s = transition(s, { type: "sufferWound" });
  assert.equal(s.wounds.length, 3);
  assert.equal(canAct(s), false);
  assert.equal(transition(s, { type: "sufferWound" }), s);
});

test("repeated condition can cause the fourth mark", () => {
  let s = transition(createCharacterState(), {
    type: "sufferCondition",
    condition: "fear",
  });
  for (let i = 0; i < 4; i++)
    s = transition(s, { type: "sufferCondition", condition: "fear" });
  assert.equal(s.outOfPlay, true);
  assert.equal(s.wounds.length, 3);
});

test("return preserves ordinary wounds and conditions", () => {
  let s = transition(createCharacterState(), {
    type: "sufferCondition",
    condition: "fear",
  });
  for (let i = 0; i < 4; i++) s = transition(s, { type: "sufferWound" });
  const next = transition(s, { type: "returnToPlay" });
  assert.ok(canAct(next));
  assert.deepEqual(next.wounds, s.wounds);
  assert.ok(next.conditions.fear);
});

test("healing a normal wound does not implicitly return to play", () => {
  let s = createCharacterState();
  for (let i = 0; i < 4; i++) s = transition(s, { type: "sufferWound" });
  s = transition(s, { type: "healWound", index: 1 });
  assert.equal(s.wounds.length, 2);
  assert.equal(s.outOfPlay, true);
});

test("removing conditions and healing invalid indices do not change other state", () => {
  let s = transition(createCharacterState(), {
    type: "sufferCondition",
    condition: "fear",
  });
  s = transition(s, { type: "sufferWound", description: "Bruise" });
  s = transition(s, { type: "removeCondition", condition: "fear" });
  assert.equal(s.conditions.fear, false);
  assert.deepEqual(s.wounds, ["Bruise"]);
  assert.deepEqual(
    transition(s, { type: "healWound", index: -1 }).wounds,
    s.wounds,
  );
});
