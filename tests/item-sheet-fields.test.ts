import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getItemSheetFields, parseItemFields } from "../src/rules/items/sheet-fields.ts";

const background = {
  slug: "test-origin",
  approachImprovements: ["will", "strength"],
  personalityOptions: ["Brave", "Quiet"],
  trainingOptions: ["Lore"],
};

const power = {
  slug: "test-power",
  requirements: "",
  activation: "No action",
  "frequency.details": "Special restriction",
  automation: "assisted",
};

const parse = (type: string, values: Record<string, unknown>) => parseItemFields(type, (key) => values[key]);

test("origin form produces only its own explicit system fields", () => {
  assert.deepEqual(parse("origin", { ...background, abilityReferences: ["test-ability"], impulse: "not for origin" }), {
    "system.slug": "test-origin",
    "system.approachImprovements": ["will", "strength"],
    "system.personalityOptions": ["Brave", "Quiet"],
    "system.trainingOptions": ["Lore"],
    "system.abilityReferences": ["test-ability"],
  });
});

test("heritage form retains impulse and gift references independently", () => {
  const result = parse("heritage", {
    ...background,
    giftReferences: ["test-gift"],
    impulse: "First line\nSecond line",
  });

  assert.equal(result["system.impulse"], "First line\nSecond line");
  assert.deepEqual(result["system.giftReferences"], ["test-gift"]);
  assert.equal(result["system.abilityReferences"], undefined);
});

test("background forms reject unknown, repeated or excessive approaches", () => {
  for (const type of ["origin", "heritage"]) {
    for (const approaches of [["will", "will"], ["will", "strength", "reason"], ["invalid"], "will"]) {
      assert.throws(
        () =>
          parse(type, {
            ...background,
            approachImprovements: approaches,
            abilityReferences: [],
            giftReferences: [],
            impulse: "",
          }),
        /approachImprovements/
      );
    }
  }
});

test("list inputs support empty drafts and reject duplicate or malformed references", () => {
  const result = parse("origin", {
    ...background,
    slug: "",
    approachImprovements: [],
    personalityOptions: ["  ", " Brave "],
    trainingOptions: [],
    abilityReferences: ["", " test-ability "],
  });

  assert.deepEqual(result["system.personalityOptions"], ["Brave"]);
  assert.deepEqual(result["system.abilityReferences"], ["test-ability"]);
  assert.deepEqual(result["system.trainingOptions"], []);

  for (const refs of [["test-ability", " test-ability "], ["Invalid Slug"], [7]]) {
    assert.throws(() => parse("origin", { ...background, abilityReferences: refs }), /abilityReferences/);
    assert.throws(() => parse("heritage", { ...background, giftReferences: refs, impulse: "" }), /giftReferences/);
  }
});

test("ability form supports declared frequencies and origin references", () => {
  for (const mode of ["unspecified", "once-per-session", "custom"]) {
    const result = parse("ability", { ...power, originReference: "test-origin", "frequency.mode": mode });
    assert.equal(result["system.frequency.mode"], mode);
    assert.equal(result["system.originReference"], "test-origin");
    assert.equal(result["system.sideEffect"], undefined);
  }
});

test("gift form preserves side effect and only allows mark-based frequency", () => {
  const values = {
    ...power,
    heritageReference: "test-heritage",
    sideEffect: "Consequence",
    "frequency.mode": "until-unmarked",
  };
  assert.equal(parse("gift", values)["system.sideEffect"], "Consequence");
  for (const mode of ["once-per-session", "custom", "unlimited", ""])
    assert.throws(() => parse("gift", { ...values, "frequency.mode": mode }), /frequency.mode/);
});

test("power forms reject malformed slugs, automation and missing inputs", () => {
  const values = { ...power, originReference: "", "frequency.mode": "custom" };

  assert.throws(() => parse("ability", { ...values, slug: "Bad slug" }), /slug/);
  assert.throws(() => parse("ability", { ...values, originReference: "Bad slug" }), /originReference/);
  assert.throws(() => parse("ability", { ...values, automation: "invalid" }), /automation/);
  assert.throws(() => parse("ability", { ...values, activation: undefined }), /activation/);
  assert.throws(() => getItemSheetFields("constructor"), /Unknown item type/);
});

test("all field and choice labels exist in both supported languages", () => {
  for (const language of ["en", "pt-BR"]) {
    const translations = JSON.parse(readFileSync(new URL(`../public/lang/${language}.json`, import.meta.url), "utf8"));

    for (const type of ["origin", "heritage", "ability", "gift"]) {
      for (const field of getItemSheetFields(type)) {
        for (const label of [field.label, ...(field.choices ?? []).map((c) => c.label)]) {
          const value = label.split(".").reduce((current, key) => current?.[key], translations);

          assert.equal(typeof value, "string", `${language}: ${label}`);
          assert.ok(value.trim());
        }
      }
    }
  }
});
