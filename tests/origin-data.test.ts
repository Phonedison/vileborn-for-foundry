import assert from "node:assert/strict";
import test from "node:test";
import { validAbilityReferences, validContentSlug, validOriginImprovements } from "../src/rules/origins/validation.ts";

test("origin improvements support drafts and two distinct approaches", () => {
  for (const value of [[], ["strength"], ["strength", "influence"]]) assert.ok(validOriginImprovements(value));
});

test("origin improvements reject unknown, duplicate and excessive approaches", () => {
  for (const value of [null, "strength", ["força"], ["will", "will"], ["will", "strength", "reason"]])
    assert.equal(validOriginImprovements(value), false);
});

test("content slugs are stable language-independent identifiers", () => {
  for (const value of ["noble", "noble-courage", "ability-1"]) assert.ok(validContentSlug(value));
  for (const value of [null, "", "Noble", "noble courage", "-noble", "noble--courage", "nobreção"])
    assert.equal(validContentSlug(value), false);
});

test("ability references accept unique stable IDs and empty drafts", () => {
  assert.ok(validAbilityReferences([]));
  assert.ok(validAbilityReferences(["noble-courage", "noble-duty"]));
  for (const value of [null, ["noble-courage", "noble-courage"], ["Invalid ID"]])
    assert.equal(validAbilityReferences(value), false);
});
