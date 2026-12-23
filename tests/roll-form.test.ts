import assert from "node:assert/strict";
import test from "node:test";
import { parseRollForm } from "../src/rules/dice/form.ts";

const fields = {
  difficulty: "5",
  difficultyAdjustment: "0",
  modifier: "0",
  advantages: "0",
  disadvantages: "0",
};
const parse = (overrides: Record<string, unknown> = {}) =>
  parseRollForm("strength", "test", { ...fields, ...overrides });

test("form accepts valid inputs and final difficulty above seven", () => {
  assert.equal(
    parse({ difficulty: "7", difficultyAdjustment: "2" }).difficulty,
    9,
  );
  assert.equal(parse({ modifier: "-2", personality: "on" }).personality, true);
  assert.equal(parse().training, false);
});

test("form rejects empty, missing and malformed numeric fields", () => {
  for (const value of [
    "",
    " ",
    undefined,
    "NaN",
    "Infinity",
    "1.5",
    "0x10",
    "1e2",
    "9007199254740992",
    0,
  ])
    assert.throws(() => parse({ modifier: value }));
});

test("form rejects invalid base difficulty, sources and flags", () => {
  for (const overrides of [
    { difficulty: "8" },
    { advantages: "-1" },
    { disadvantages: "-1" },
    { personality: "false" },
    { objective: 4 },
  ])
    assert.throws(() => parse(overrides));
});

test("reaction uses its own target and ignores omitted test fields", () => {
  const result = parseRollForm("will", "reaction", {
    ...fields,
    difficulty: "9",
    difficultyAdjustment: undefined,
  });
  assert.equal(result.difficulty, 9);
  assert.equal(result.personality, false);
});

test("dark form requires a valid threshold", () => {
  for (const darkness of [undefined, "", "5"])
    assert.throws(() =>
      parseRollForm("strength", "dark", { ...fields, darkness }),
    );
  assert.equal(
    parseRollForm("strength", "dark", { ...fields, darkness: "3" }).darkness,
    3,
  );
});
