import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ACTOR_TYPES } from "../src/config/system.ts";
import type { VilebornActor } from "../src/documents/actor.ts";
import {
  challengeProgress,
  compareOpposition,
  contributionFromRoll,
  darknessEffects,
  defaultChallenge,
  parseChallengeDefinition,
  pendingTriggers,
  planChallenge,
  type ChallengeState,
  type Contribution,
} from "../src/rules/challenges.ts";
import { createCharacterState } from "../src/rules/character.ts";
import { buildPlan, resolveRoll, selectKept, type RollRequest } from "../src/rules/dice/engine.ts";
import { applyBondToOutcome } from "../src/rules/social.ts";
import { commitChallenge, commitChallengeAction } from "../src/services/challenge-service.ts";
import { executeRoll } from "../src/services/roll-service.ts";

const definition = (changes: Record<string, unknown> = {}) => ({
  goal: "6",
  strength: "2",
  will: "-1",
  influence: "0",
  reason: "0",
  precision: "0",
  subterfuge: "0",
  category: "Test",
  description: "A threat",
  specialRules: "Narrative only",
  setbackGuide: "A cost",
  reference: "Core 214",
  darkness: "on",
  triggers: "2: first\n4: second",
  effects: "8+: one\n12: two",
  ...changes,
});
const parse = (state: ChallengeState, values: Record<string, unknown> = definition()) =>
  parseChallengeDefinition(state, (key) => values[key]);
const entry = (messageId = "ChatMessage.a", successes = 1, changes: Partial<Contribution> = {}): Contribution => ({
  messageId,
  successes,
  setbacks: 1,
  darkness: 8,
  table: true,
  counts: true,
  ...changes,
});
const record = (state: ChallengeState, e: Contribution) => planChallenge(state, { type: "record", entry: e }, true);
const request: RollRequest = {
  kind: "test",
  approach: "will",
  difficulty: 5,
  modifier: 0,
  advantages: 0,
  disadvantages: 0,
  personality: false,
  training: false,
  objective: "",
  darkness: 6,
};

test("challenge defaults are independent and definitions preserve progress", () => {
  const a = defaultChallenge(),
    b = defaultChallenge();
  a.modifiers.strength = 1;
  assert.equal(b.modifiers.strength, 0);
  const original = record(b, entry());
  const next = parse(original);
  assert.equal(next.modifiers.strength, 2);
  assert.equal(next.modifiers.will, -1);
  assert.equal(next.goal, 6);
  assert.equal(challengeProgress(next), 1);
  assert.equal(original.description, "");
  assert.equal(next.reference, "Core 214");
});

test("challenge definition rejects malformed numbers, duplicate and out-of-range rows, and incomplete darkness tables", () => {
  for (const changes of [
    { goal: "0" },
    { goal: "1.5" },
    { goal: "101" },
    { strength: "NaN" },
    { triggers: "7: too late" },
    { triggers: "2+: invalid" },
    { triggers: "2: one\n2: two" },
    { effects: "13+: invalid" },
    { effects: "8: one\n8+: two" },
    { effects: "" },
    { darkness: "" },
  ])
    assert.throws(() => parse(defaultChallenge(), definition(changes)), /Invalid/);
  const mundane = parse(defaultChallenge(), definition({ darkness: "", effects: "" }));
  assert.equal(mundane.darkness, false);
});

test("multi-success progress triggers all crossed boxes and acknowledges each only once", () => {
  let s = parse(defaultChallenge());
  s = record(s, entry("ChatMessage.a", 3));
  s = record(s, entry("ChatMessage.b", 3));
  assert.equal(challengeProgress(s), 6);
  assert.deepEqual(
    pendingTriggers(s).map((t) => t.at),
    [2, 4]
  );
  s = planChallenge(s, { type: "acknowledge", at: 2 }, true);
  assert.deepEqual(
    pendingTriggers(s).map((t) => t.at),
    [4]
  );
  assert.throws(() => planChallenge(s, { type: "acknowledge", at: 2 }, true), /Invalid/);
  assert.deepEqual(parse(s).acknowledged, [2]);
  assert.deepEqual(parse(s, definition({ triggers: "2: changed\n4: second" })).acknowledged, []);
});

test("roll records are idempotent and a later bond updates rather than doubles a contribution", () => {
  const s = record(defaultChallenge(), entry());
  assert.equal(record(s, entry()), s);
  const changed = record(s, entry("ChatMessage.a", 2, { setbacks: 0 }));
  assert.equal(challengeProgress(changed), 2);
  assert.equal(changed.contributions.length, 1);
  assert.equal(challengeProgress(s), 1);
  assert.equal(challengeProgress(planChallenge(changed, { type: "remove", messageId: "ChatMessage.a" }, true)), 0);
});

test("GM can log a roll and its consequences without granting progress", () => {
  const s = record(defaultChallenge(), entry("ChatMessage.a", 3, { counts: false }));
  assert.equal(challengeProgress(s), 0);
  assert.equal(s.contributions[0]?.successes, 3);
  assert.equal(s.contributions[0]?.darkness, 8);
  assert.equal(challengeProgress(record(s, entry("ChatMessage.a", 3))), 3);
});

test("manual corrections and rounds preserve history and reject negative totals or invalid permission", () => {
  const s = defaultChallenge();
  assert.throws(() => planChallenge(s, { type: "adjust", delta: -1 }, true), /Invalid/);
  assert.throws(() => planChallenge(s, { type: "round" }, false), /Permission/);
  const a = planChallenge(record(s, entry()), { type: "adjust", delta: 2 }, true);
  const b = planChallenge(a, { type: "round" }, true);
  assert.equal(challengeProgress(b), 3);
  assert.equal(b.round, 2);
  assert.deepEqual(b.contributions, a.contributions);
  assert.throws(() => record(s, entry("ChatMessage.a", 4)), /Invalid/);
  assert.throws(() => record(s, entry("ChatMessage.a", 1, { darkness: 0 })), /Invalid/);
});

test("darkness table supports exact and threshold rows, reports all matches, and rejects invalid dice", () => {
  const s = parse(defaultChallenge());
  assert.deepEqual(darknessEffects(s, 7), []);
  assert.deepEqual(
    darknessEffects(s, 8).map((e) => e.at),
    [8]
  );
  assert.deepEqual(
    darknessEffects(s, 11).map((e) => e.at),
    [8]
  );
  assert.deepEqual(
    darknessEffects(s, 12).map((e) => e.at),
    [12, 8]
  );
  assert.throws(() => darknessEffects(s, 13), /Invalid/);
});

test("custom challenge darkness rolls a d12 without generic setbacks and never counts it as a character die", () => {
  const s = createCharacterState();
  const plan = buildPlan(s, { ...request, kind: "dark", challengeTable: true });
  const out = resolveRoll(plan, [5], 12);
  assert.equal(out.successes, 1);
  assert.equal(out.setbacks, 1);
  assert.equal(out.darknessSetbacks, 0);
  assert.equal(out.totalSetbacks, 1);
  assert.equal(out.kept.adjusted, 5);
  assert.equal(out.darknessResult, 12);
  const ordinary = resolveRoll(buildPlan(s, { ...request, kind: "dark" }), [5], 12);
  assert.equal(ordinary.darknessSetbacks, 1);
  assert.throws(() => buildPlan(s, { ...request, challengeTable: true }), /Invalid challenge/);
  assert.throws(() => buildPlan(s, { ...request, kind: "reaction", challengeTable: true }), /Invalid challenge/);
});

test("challenge darkness uses the ordinary roll adapter, preserves bond replacement and multi-keep", async () => {
  const s = createCharacterState();
  s.progression.stage = 2;
  s.approaches.will = 8;
  s.personality = ["P"];
  const faces: number[] = [];
  const result = await executeRoll(
    s,
    { ...request, personality: true, kind: "dark", challengeTable: true },
    {
      roll: async (die) => {
        faces.push(die);
        return { values: die === 12 ? [11] : [3, 7], record: die };
      },
      chooseReroll: async () => null,
    }
  );
  assert.deepEqual(faces, [8, 12]);
  const supported = selectKept(result.plan, applyBondToOutcome(result.plan, result.outcome, 0, 8), 2);
  assert.equal(supported.successes, 2);
  assert.equal(supported.darknessSetbacks, 0);
  assert.equal(supported.darknessResult, 11);
  assert.equal(contributionFromRoll("ChatMessage.x", "dark", supported, true).successes, 2);
});

test("confrontation compares effective highest results and preserves ties without using difficulty or total successes", () => {
  const plan = buildPlan(createCharacterState(), request);
  const a = resolveRoll(plan, [4]),
    b = resolveRoll(plan, [5]);
  assert.deepEqual(compareOpposition(a, b), { values: [4, 5], winners: [1] });
  const supported = applyBondToOutcome(plan, a, 0, 5);
  assert.deepEqual(compareOpposition(supported, b), { values: [5, 5], winners: [0, 1] });
  assert.throws(() => contributionFromRoll("ChatMessage.r", "reaction", b), /Invalid/);
});

test("challenge service persists changed branches, serializes identical contributions, and rejects stale or unauthorized edits", async () => {
  let state = defaultChallenge();
  const updates: Record<string, unknown>[] = [];
  const actor = {
    uuid: "Actor.challenge",
    type: "challenge",
    isOwner: true,
    name: "Test",
    get challengeState() {
      return state;
    },
    update: async (patch: Record<string, unknown>) => {
      updates.push(patch);
      for (const [key, value] of Object.entries(patch)) {
        if (key.startsWith("system.")) state = { ...state, [key.slice(7)]: value };
      }
    },
  } as unknown as VilebornActor;
  const action = { type: "record", entry: entry() } as const;
  await Promise.all([
    commitChallengeAction(actor, action, () => true),
    commitChallengeAction(actor, action, () => true),
  ]);
  assert.equal(updates.length, 1);
  assert.deepEqual(Object.keys(updates[0]!), ["system.contributions"]);
  assert.equal(challengeProgress(state), 1);
  await assert.rejects(
    commitChallengeAction(actor, { type: "round" }, () => false),
    /Permission/
  );
  await assert.rejects(
    commitChallengeAction(actor, { type: "round" }, () => true, JSON.stringify(defaultChallenge())),
    /Changed/
  );
  await commitChallenge(
    actor,
    (s) => parse(s),
    () => true,
    JSON.stringify(state),
    "New name"
  );
  assert.equal(updates[1]?.name, "New name");
  assert.equal(challengeProgress(state), 1);
});

test("challenge actor subtype is declared in the manifest and localized in both languages", () => {
  const manifest = JSON.parse(readFileSync(new URL("../public/system.json", import.meta.url), "utf8"));
  assert.deepEqual(Object.keys(manifest.documentTypes.Actor).sort(), Object.values(ACTOR_TYPES).sort());
  for (const lang of manifest.languages) {
    const labels = JSON.parse(readFileSync(new URL(`../public/${lang.path}`, import.meta.url), "utf8"));
    assert.ok(labels.TYPES.Actor.challenge);
    assert.ok(labels.VILEBORN.Challenge.Title);
  }
});
