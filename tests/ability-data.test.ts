import assert from "node:assert/strict";
import test from "node:test";
import {
  ABILITY_AUTOMATION,
  ABILITY_FREQUENCY,
  validAbilityAutomation,
  validAbilityFrequency,
  validOptionalAbilitySlug,
} from "../src/rules/abilities/validation.ts";

test("ability and origin identifiers allow drafts and stable content slugs", () => {
  for (const value of ["", "noble", "test-ability", "ability-2"]) assert.ok(validOptionalAbilitySlug(value));
  for (const value of [null, undefined, 1, "Invalid Slug", "-invalid", "a--b", "ação"])
    assert.equal(validOptionalAbilitySlug(value), false);
});

test("ability automation accepts only the declared metadata modes", () => {
  assert.deepEqual(ABILITY_AUTOMATION, ["narrative", "assisted", "automatic"]);
  for (const value of ABILITY_AUTOMATION) assert.ok(validAbilityAutomation(value));
  for (const value of [null, undefined, "", "auto", "Automatic", 1]) assert.equal(validAbilityAutomation(value), false);
});

test("ability frequency supports unspecified, session and custom metadata", () => {
  assert.deepEqual(ABILITY_FREQUENCY, ["unspecified", "once-per-session", "custom"]);
  for (const value of ABILITY_FREQUENCY) assert.ok(validAbilityFrequency(value));
  for (const value of [null, undefined, "", "daily", "Once-per-session", 1])
    assert.equal(validAbilityFrequency(value), false);
});
