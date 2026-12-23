import assert from "node:assert/strict";
import test from "node:test";
import { validContentSlug, validGiftReferences, validHeritageImprovements } from "../src/rules/heritage/validation.ts";

test("heritage improvements allow drafts and two distinct approaches", () => {
  for (const value of [[], ["will"], ["will", "reason"]]) assert.ok(validHeritageImprovements(value));
});

test("heritage improvements reject invalid, duplicate and excessive approaches", () => {
  for (const value of [null, "will", ["unknown"], ["will", "will"], ["will", "strength", "reason"]])
    assert.equal(validHeritageImprovements(value), false);
});

test("heritage content uses stable slugs", () => {
  assert.ok(validContentSlug("custom-heritage"));
  for (const value of [null, "", "Custom Heritage", "herança"]) assert.equal(validContentSlug(value), false);
});

test("gift references allow drafts and unique stable IDs only", () => {
  assert.ok(validGiftReferences([]));
  assert.ok(validGiftReferences(["gift-one", "gift-two"]));
  for (const value of [null, ["gift-one", "gift-one"], ["Invalid Gift"], [""]])
    assert.equal(validGiftReferences(value), false);
});
