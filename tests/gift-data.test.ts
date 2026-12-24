import assert from "node:assert/strict";
import test from "node:test";
import {
  GIFT_AUTOMATION,
  GIFT_FREQUENCY,
  validGiftAutomation,
  validGiftFrequency,
  validOptionalGiftSlug,
} from "../src/rules/gifts/validation.ts";

test("gift and heritage identifiers allow drafts and stable content slugs", () => {
  for (const value of ["", "test-heritage", "test-gift", "gift-2"]) assert.ok(validOptionalGiftSlug(value));
  for (const value of [null, undefined, 1, "Invalid Slug", "-invalid", "a--b", "ação"])
    assert.equal(validOptionalGiftSlug(value), false);
});

test("gift automation accepts only declared metadata modes", () => {
  assert.deepEqual(GIFT_AUTOMATION, ["narrative", "assisted", "automatic"]);
  for (const value of GIFT_AUTOMATION) assert.ok(validGiftAutomation(value));
  for (const value of [null, undefined, "", "auto", "Automatic", 1]) assert.equal(validGiftAutomation(value), false);
});

test("gift frequency is limited by its mark rather than a session reset", () => {
  assert.deepEqual(GIFT_FREQUENCY, ["until-unmarked"]);
  assert.ok(validGiftFrequency("until-unmarked"));
  for (const value of [null, undefined, "", "once-per-session", "custom", "unlimited", 1])
    assert.equal(validGiftFrequency(value), false);
});
