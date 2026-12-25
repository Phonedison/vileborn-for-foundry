import assert from "node:assert/strict";
import test from "node:test";
import type { VilebornActor } from "../src/documents/actor.ts";
import { createCharacterState } from "../src/rules/character.ts";
import { buildPlan, resolveRoll, type RollRequest } from "../src/rules/dice/engine.ts";
import { applyBondToOutcome, bondSupportDice, planSocialAction, type SocialAction } from "../src/rules/social.ts";
import { commitSocialAction } from "../src/services/social-service.ts";

const target = "Actor.companion";
const add: SocialAction = { type: "addBond", targetUuid: target, name: "Companion" };
const bonded = () => planSocialAction(createCharacterState(), add, false);
const spend: SocialAction = { type: "spendBond", targetUuid: target, strength: 4 };
const motivated = () => {
  const state = createCharacterState();
  state.social.aspiration.text = "Protect my friend";
  state.social.duty.text = "Complete the mission";
  state.wounds = ["First", "Second"];
  state.conditions.fear = true;
  return state;
};
const request: RollRequest = {
  kind: "test",
  approach: "will",
  difficulty: 5,
  personality: false,
  training: false,
  modifier: 0,
  advantages: 0,
  disadvantages: 0,
  darkness: 6,
  objective: "",
};

test("social defaults are independent; bonds start at four and reject duplicate targets", () => {
  const original = createCharacterState();
  const next = planSocialAction(original, add, false);
  assert.deepEqual(original.social.bonds, []);
  assert.deepEqual(next.social.bonds, [{ targetUuid: target, name: "Companion", strength: 4, marked: false }]);
  assert.throws(() => planSocialAction(next, add, false), /Invalid/);
});

test("GM bond strengthening and weakening obey the four to ten range", () => {
  let state = bonded();
  const up: SocialAction = { type: "changeBond", targetUuid: target, delta: 1 };
  const down: SocialAction = { type: "changeBond", targetUuid: target, delta: -1 };
  assert.throws(() => planSocialAction(state, up, false), /Permission/);
  assert.throws(() => planSocialAction(state, down, true), /Invalid/);
  for (let i = 0; i < 6; i++) state = planSocialAction(state, up, true);
  assert.equal(state.social.bonds[0]?.strength, 10);
  assert.throws(() => planSocialAction(state, up, true), /Invalid/);
  assert.equal(planSocialAction(state, down, true).social.bonds[0]?.strength, 9);
});

test("a spent bond cannot be used twice; new act reset does not reset powers or motivations", () => {
  const state = bonded();
  state.social.aspiration.marked = true;
  state.powers.heritageMarks = 2;
  const used = planSocialAction(state, spend, true);
  assert.equal(used.social.bonds[0]?.marked, true);
  assert.throws(() => planSocialAction(used, spend, true), /Invalid/);
  assert.throws(() => planSocialAction(used, { type: "resetBonds" }, false), /Permission/);
  const reset = planSocialAction(used, { type: "resetBonds" }, true);
  assert.equal(reset.social.bonds[0]?.marked, false);
  assert.equal(reset.social.aspiration.marked, true);
  assert.equal(reset.powers.heritageMarks, 2);
});

test("anger and out of play prevent bond use; changed strength is rejected", () => {
  const state = bonded();
  state.conditions.anger = true;
  assert.throws(() => planSocialAction(state, spend, true), /Blocked/);
  state.conditions.anger = false;
  state.outOfPlay = true;
  assert.throws(() => planSocialAction(state, spend, true), /Blocked/);
  state.outOfPlay = false;
  assert.throws(() => planSocialAction(state, { ...spend, strength: 5 }, true), /Invalid/);
});

test("bond improves an ordinary adjusted result and recalculates success without changing natural dice", () => {
  const plan = buildPlan(createCharacterState(), { ...request, modifier: -1 });
  const outcome = resolveRoll(plan, [4]);
  const improved = applyBondToOutcome(plan, outcome, 0, 6);
  assert.equal(improved.kept.adjusted, 6);
  assert.equal(improved.kept.natural, 4);
  assert.equal(improved.successes, 1);
  assert.equal(improved.setbacks, 0);
  assert.equal(outcome.kept.adjusted, 3);
  assert.throws(() => applyBondToOutcome(plan, improved, 0, 6), /Invalid/);
});

test("bond cannot target the darkness die and preserves darkness setbacks", () => {
  const state = createCharacterState();
  const plan = buildPlan(state, { ...request, kind: "dark" });
  const outcome = resolveRoll(plan, [2], 9);
  assert.throws(() => applyBondToOutcome(plan, outcome, 1, 8), /Invalid/);
  const improved = applyBondToOutcome(plan, outcome, 0, 8);
  assert.equal(improved.darknessResult, 9);
  assert.equal(improved.totalSetbacks, 1);
  assert.equal(improved.successes, 1);
});

test("bond preserves reaction disadvantage selection and can improve a failed reaction", () => {
  const plan = buildPlan(createCharacterState(), { ...request, kind: "reaction", disadvantages: 1 });
  const outcome = resolveRoll(plan, [2, 5]);
  const improved = applyBondToOutcome(plan, outcome, 0, 8);
  assert.equal(improved.kept.adjusted, 5);
  assert.equal(improved.reactionPassed, true);
  assert.equal(improved.successes, 0);
});

test("aspiration removes exactly one wound and cannot be used again until restored", () => {
  const state = motivated();
  const action: SocialAction = { type: "useAspiration", index: 1 };
  const next = planSocialAction(state, action, false);
  assert.deepEqual(next.wounds, ["First"]);
  assert.equal(next.social.aspiration.marked, true);
  assert.deepEqual(state.wounds, ["First", "Second"]);
  assert.throws(() => planSocialAction(next, action, false), /Invalid/);
  assert.throws(() => planSocialAction(next, { type: "restoreMotivation", kind: "aspiration" }, false), /Permission/);
  assert.equal(
    planSocialAction(next, { type: "restoreMotivation", kind: "aspiration" }, true).social.aspiration.marked,
    false
  );
});

test("duty removes one existing condition; confusion blocks both motivations", () => {
  const state = motivated();
  const action: SocialAction = { type: "useDuty", condition: "fear" };
  state.conditions.confusion = true;
  assert.throws(() => planSocialAction(state, action, false), /Blocked/);
  assert.throws(() => planSocialAction(state, { type: "useAspiration", index: 0 }, false), /Blocked/);
  state.conditions.confusion = false;
  const next = planSocialAction(state, action, false);
  assert.equal(next.conditions.fear, false);
  assert.equal(next.social.duty.marked, true);
  assert.deepEqual(next.wounds, state.wounds);
});

test("duty assignment and replacement require GM, while initial aspiration belongs to owner", () => {
  const state = createCharacterState();
  assert.throws(
    () => planSocialAction(state, { type: "setMotivation", kind: "duty", text: "Task" }, false),
    /Permission/
  );
  const next = planSocialAction(state, { type: "setMotivation", kind: "aspiration", text: " Hope " }, false);
  assert.equal(next.social.aspiration.text, "Hope");
  next.social.aspiration.marked = true;
  const changed = planSocialAction(next, { type: "setMotivation", kind: "aspiration", text: "New hope" }, true);
  assert.equal(changed.social.aspiration.marked, true);
});

test("GM grants resources, durable use preserves them and consumable use removes only the selected entry", () => {
  const durable = { name: "Relic", details: "Relevant vulnerability", consumable: false };
  const consumable = { name: "Elixir", details: "One use", consumable: true };
  const state = createCharacterState();
  assert.throws(() => planSocialAction(state, { type: "addResource", ...durable }, false), /Permission/);
  let next = planSocialAction(state, { type: "addResource", ...durable }, true);
  next = planSocialAction(next, { type: "addResource", ...consumable }, true);
  assert.equal(planSocialAction(next, { type: "useResource", index: 0, expected: durable }, true), next);
  assert.throws(() => planSocialAction(next, { type: "useResource", index: 1, expected: durable }, true), /Invalid/);
  assert.deepEqual(
    planSocialAction(next, { type: "useResource", index: 1, expected: consumable }, true).social.resources,
    [durable]
  );
});

test("social service persists motivation and wound together and rejects stale or unauthorized mutations", async () => {
  const state = motivated();
  const patches: Record<string, unknown>[] = [];
  const actor = {
    uuid: "Actor.social",
    isOwner: true,
    get characterState() {
      return structuredClone(state);
    },
    async update(patch: Record<string, unknown>) {
      patches.push(patch);
      for (const [key, value] of Object.entries(patch))
        (state as unknown as Record<string, unknown>)[key.slice(7)] = structuredClone(value);
    },
  };
  const typed = actor as unknown as VilebornActor;
  await assert.rejects(
    commitSocialAction(typed, { type: "useAspiration", index: 0 }, () => false, "stale"),
    /Changed/
  );
  const results = await Promise.allSettled([
    commitSocialAction(typed, { type: "useAspiration", index: 0 }, () => false),
    commitSocialAction(typed, { type: "useAspiration", index: 0 }, () => false),
  ]);
  assert.deepEqual(
    results.map((r) => r.status),
    ["fulfilled", "rejected"]
  );
  assert.equal(patches.length, 1);
  assert.deepEqual(Object.keys(patches[0]!).sort(), ["system.social", "system.wounds"]);
  actor.isOwner = false;
  await assert.rejects(
    commitSocialAction(typed, { type: "resetBonds" }, () => true),
    /Permission/
  );
});

test("bond choices are directional and require another available supporter", () => {
  const outcome = resolveRoll(buildPlan(createCharacterState(), request), [2]);
  const supporter = bonded();
  assert.deepEqual(bondSupportDice(supporter, "Actor.helper", target, outcome), [{ index: 0, before: 2, strength: 4 }]);
  assert.deepEqual(bondSupportDice(supporter, target, "Actor.helper", outcome), []);
  assert.deepEqual(bondSupportDice(supporter, target, target, outcome), []);
  assert.deepEqual(bondSupportDice(createCharacterState(), "Actor.helper", target, outcome), []);
  assert.deepEqual(bondSupportDice(planSocialAction(supporter, spend, true), "Actor.helper", target, outcome), []);
  supporter.conditions.anger = true;
  assert.deepEqual(bondSupportDice(supporter, "Actor.helper", target, outcome), []);
  supporter.conditions.anger = false;
  supporter.outOfPlay = true;
  assert.deepEqual(bondSupportDice(supporter, "Actor.helper", target, outcome), []);
});

test("bond choices are recalculated from current strength and never include the darkness die", () => {
  const plan = buildPlan(createCharacterState(), { ...request, kind: "dark" });
  const outcome = resolveRoll(plan, [4], 1);
  const supporter = bonded();
  assert.deepEqual(bondSupportDice(supporter, "Actor.helper", target, outcome), []);
  const stronger = planSocialAction(supporter, { type: "changeBond", targetUuid: target, delta: 1 }, true);
  assert.deepEqual(bondSupportDice(stronger, "Actor.helper", target, outcome), [{ index: 0, before: 4, strength: 5 }]);
});
