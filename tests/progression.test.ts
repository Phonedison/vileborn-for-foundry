import assert from "node:assert/strict";
import test from "node:test";
import type { VilebornActor } from "../src/documents/actor.ts";
import { createCharacterState } from "../src/rules/character.ts";
import { buildPlan, resolveRoll, selectKept, type RollRequest } from "../src/rules/dice/engine.ts";
import { learnedPowers, planPowerUse } from "../src/rules/powers.ts";
import {
  defaultProgression,
  eligibleGifts,
  planProgression,
  type ProgressionAction,
} from "../src/rules/progression.ts";
import { applyBondToOutcome } from "../src/rules/social.ts";
import { commitProgression } from "../src/services/progression-service.ts";
import { executeRoll } from "../src/services/roll-service.ts";

const state = () => {
  const s = createCharacterState();
  s.backgrounds.origin.itemId = "o";
  s.backgrounds.heritage.itemId = "h";
  s.backgrounds.heritage.powerId = "g";
  s.backgrounds.heritage.impulse = "test";
  return s;
};

const gift = (id: string, slug: string, ref = "test-heritage") => ({
  id,
  type: "gift",
  name: id,
  system: { slug, heritageReference: ref, frequency: { mode: "until-unmarked" } },
});

const items = [
  {
    id: "h",
    type: "heritage",
    name: "H",
    system: { slug: "test-heritage", giftReferences: ["gift-one", "gift-two", "gift-three"] },
  },
  gift("g", "gift-one"),
  gift("g2", "gift-two"),
  gift("bad", "gift-three", "wrong"),
];

const apply = (s: ReturnType<typeof state>, action: ProgressionAction, gm = true) =>
  planProgression(s, items, action, gm);

const request: RollRequest = {
  kind: "test",
  approach: "will",
  difficulty: 5,
  personality: true,
  training: true,
  modifier: 0,
  advantages: 0,
  disadvantages: 0,
  darkness: 6,
  objective: "",
};

const experienced = (stage: 1 | 2 | 3) => {
  const s = state();
  s.progression.stage = stage;
  s.approaches.will = 8;
  s.personality = ["P"];
  s.training = ["T"];
  return s;
};

test("progression defaults are independent and preserve the first-act rules", () => {
  const a = createCharacterState(),
    b = createCharacterState();
  assert.deepEqual(a.progression, defaultProgression());
  a.progression.doses = 1;
  assert.equal(b.progression.doses, 0);
});

test("only GM can grant progression; each act grants each category at most once", () => {
  const s = state(),
    grant = { type: "grant", kind: "approach", value: "will" } as const;
  assert.throws(() => apply(s, grant, false), /Permission/);

  const next = apply(s, grant);
  assert.equal(next.approaches.will, 8);
  assert.equal(s.approaches.will, 6);
  assert.throws(() => apply(next, grant), /Invalid/);
  assert.equal(apply(apply(next, { type: "advance" }), grant).approaches.will, 10);
  assert.throws(
    () => apply(apply(apply(apply(next, { type: "advance" }), grant), { type: "advance" }), grant),
    /Invalid/
  );
});

test("trait advancements reject blanks and duplicates and do not replace existing traits", () => {
  const s = state();
  s.personality = ["old"];
  assert.throws(() => apply(s, { type: "grant", kind: "personality", value: " " }), /Invalid/);
  assert.throws(() => apply(s, { type: "grant", kind: "personality", value: "old" }), /Invalid/);
  assert.deepEqual(apply(s, { type: "grant", kind: "personality", value: " new " }).personality, ["old", "new"]);
});

test("new gifts must belong to the applied heritage and become usable once learned", () => {
  const s = state();
  assert.deepEqual(
    eligibleGifts(s, items).map((g) => g.id),
    ["g2"]
  );
  assert.throws(() => apply(s, { type: "grant", kind: "gift", value: "bad" }), /Invalid/);

  const next = apply(s, { type: "grant", kind: "gift", value: "g2" });
  assert.deepEqual(
    learnedPowers(next, items).map((g) => g.id),
    ["g", "g2"]
  );
  assert.deepEqual(planPowerUse(next, items, "g2").powers.markedGifts, ["g2"]);
  assert.deepEqual(eligibleGifts(next, items), []);
});

test("act transitions restore bonds only; sessions reset ability uses", () => {
  const s = state();
  s.social.bonds = [{ targetUuid: "Actor.other", name: "Other", strength: 5, marked: true }];
  s.social.aspiration.marked = true;
  s.powers.heritageMarks = 2;
  s.powers.usedAbilities = ["a"];

  const next = apply(s, { type: "advance" });
  assert.equal(next.progression.stage, 2);
  assert.equal(next.social.bonds[0]?.marked, false);
  assert.equal(next.social.aspiration.marked, true);
  assert.deepEqual(next.powers, s.powers);
  assert.deepEqual(apply(next, { type: "session" }).powers.usedAbilities, []);
  assert.throws(() => apply(apply(next, { type: "advance" }), { type: "advance" }), /Invalid/);
});

test("rapid progression permits one grant per session and three per category", () => {
  let s = apply(state(), { type: "rapid" });
  for (let i = 0; i < 3; i++) {
    s = apply(s, { type: "grant", kind: "training", value: `T${i}` });
    assert.throws(() => apply(s, { type: "grant", kind: "personality", value: "P" }), /Invalid/);
    s = apply(s, { type: "session" });
  }
  assert.throws(() => apply(s, { type: "grant", kind: "training", value: "T4" }), /Invalid/);
  assert.equal(apply(s, { type: "grant", kind: "personality", value: "P" }).personality.length, 1);
});

test("experience keeps one, two or three highest eligible dice; ties are optional setbacks", () => {
  for (const stage of [1, 2, 3] as const) {
    const p = buildPlan(experienced(stage), request);
    assert.equal(resolveRoll(p, [6, 7, 8]).successes, stage);
  }

  const p = buildPlan(experienced(2), request),
    r = resolveRoll(p, [1, 5, 7]);
  assert.equal(r.successes, 1);
  assert.equal(r.setbacks, 0);
  assert.equal(selectKept(p, r, 2).successes, 2);
  assert.equal(selectKept(p, r, 2).setbacks, 1);
  assert.throws(() => selectKept(p, r, 3), /Invalid/);
  assert.equal(resolveRoll(p, [1, 2, 3]).setbacks, 1);
});

test("experience leaves reactions and ordinary darkness unchanged", () => {
  const s = experienced(3);

  const reaction = buildPlan(s, { ...request, kind: "reaction", disadvantages: 1 });
  assert.equal(resolveRoll(reaction, [3, 7]).reactionPassed, false);

  const p = buildPlan(s, { ...request, kind: "dark" });

  const r = resolveRoll(p, [6, 7, 8], 12);
  assert.equal(r.successes, 3);
  assert.equal(r.darknessSetbacks, 1);
  assert.equal(r.keptDice?.length, 3);
  s.powers.heritageMarks = 1;

  const h = buildPlan(s, { ...request, kind: "dark", heritage: true, darkness: 9 });
  assert.equal(resolveRoll(h, [1, 2, 6], 10).successes, 2);
});

test("bond support respects multi-keep and preserves the natural dice", () => {
  const p = buildPlan(experienced(3), request),
    r = resolveRoll(p, [2, 6, 7]);

  const next = applyBondToOutcome(p, r, 0, 8);
  assert.equal(next.successes, 3);
  assert.equal(next.dice[0]?.natural, 2);
});

test("roll adapter allows choosing the number of kept dice after rolling", async () => {
  const r = await executeRoll(experienced(2), request, {
    roll: async () => ({ values: [1, 5, 7], record: null }),
    chooseReroll: async () => null,
    chooseKeep: async () => 2,
  });
  assert.equal(r.outcome.successes, 2);
  assert.equal(r.outcome.setbacks, 1);
});

test("devaneio consumes one dose, applies stage threshold and delayed or immediate healing", () => {
  let s = state();
  s.progression.stage = 2;
  s.wounds = ["w"];
  s.powers.heritageMarks = 2;
  s.powers.markedGifts = ["g"];
  s.conditions.fear = true;
  s = apply(s, { type: "dose" });
  s = apply(s, { type: "consume", method: "drink", result: 2 });
  assert.equal(s.progression.dependency, 1);
  assert.equal(s.progression.pendingHealing, 1);
  assert.equal(s.wounds.length, 1);
  s = apply(s, { type: "heal" });
  assert.deepEqual(s.wounds, []);
  assert.equal(s.powers.heritageMarks, 0);
  assert.deepEqual(s.powers.markedGifts, []);
  assert.equal(s.conditions.fear, true);
  s.wounds = ["new"];
  s = apply(apply(s, { type: "dose" }), { type: "consume", method: "inject", result: 3 });
  assert.deepEqual(s.wounds, []);
  assert.equal(s.progression.dependency, 1);
  assert.equal(apply(s, { type: "withdrawal" }).progression.dependency, 0);
  assert.throws(() => apply(s, { type: "consume", method: "inhale", result: 1 }), /Invalid/);
});

test("progression service commits a single update, rejects stale previews and non-GM", async () => {
  let s = state();

  const updates: Record<string, unknown>[] = [];

  const actor = {
    uuid: "Actor.progression-test",
    isOwner: true,
    get characterState() {
      return s;
    },
    items: { contents: items },
    update: async (patch: Record<string, unknown>) => {
      updates.push(patch);
      s = { ...s, progression: patch["system.progression"] as typeof s.progression };
    },
  } as unknown as VilebornActor;

  const before = JSON.stringify(s);
  await assert.rejects(
    commitProgression(actor, { type: "advance" }, () => false, before),
    /Permission/
  );
  await commitProgression(actor, { type: "advance" }, () => true, before);
  assert.equal(updates.length, 1);
  assert.equal(s.progression.stage, 2);
  await assert.rejects(
    commitProgression(actor, { type: "advance" }, () => true, before),
    /Changed/
  );
});

test("group synchronization is forward-only and idempotent, preserving individual grants", () => {
  const s = apply(state(), { type: "grant", kind: "training", value: "individual" });
  s.social.bonds = [{ targetUuid: "Actor.other", name: "Other", strength: 4, marked: true }];
  s.powers.usedAbilities = ["a"];

  const action = { type: "sync", stage: 3, mode: "acts", session: 2 } as const;

  const next = apply(s, action);
  assert.equal(next.progression.stage, 3);
  assert.equal(next.progression.session, 2);
  assert.equal(next.social.bonds[0]?.marked, false);
  assert.deepEqual(next.powers.usedAbilities, []);
  assert.deepEqual(next.training, ["individual"]);
  assert.deepEqual(next.progression.grants, s.progression.grants);
  assert.equal(apply(next, action), next);
  assert.throws(() => apply(next, { ...action, stage: 2 }), /Invalid/);
  assert.throws(() => apply(next, { ...action, mode: "rapid" }), /Invalid/);
});
