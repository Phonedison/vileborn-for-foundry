import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultMessageMode, MESSAGE_MODES, parseMessageMode, requiresGMReroll } from "../src/chat/visibility.ts";

test("accepts the four native V14 dice message modes", () => {
  for (const mode of MESSAGE_MODES) assert.equal(parseMessageMode(mode), mode);
});

test("rejects missing or unknown modes rather than publishing publicly", () => {
  for (const value of [undefined, null, "", "publicroll", "ic", "unknown", 0]) {
    assert.throws(() => parseMessageMode(value));
  }
});

test("native preference is preserved except IC which maps to public", () => {
  for (const mode of MESSAGE_MODES) assert.equal(defaultMessageMode(mode), mode);
  assert.equal(defaultMessageMode("ic"), "public");
  assert.throws(() => defaultMessageMode("unknown"));
});

test("blind player tests with effective edge require GM execution", () => {
  for (const kind of ["test", "dark"] as const) {
    for (const [advantages, disadvantages] of [
      [1, 0],
      [0, 1],
    ] as const) {
      const request = { kind, advantages, disadvantages };
      assert.equal(requiresGMReroll("blind", false, request), true);
      assert.equal(requiresGMReroll("blind", true, request), false);
      for (const mode of ["public", "gm", "self"] as const) assert.equal(requiresGMReroll(mode, false, request), false);
    }
  }
});

test("blind reactions and cancelled edge do not need interactive reroll", () => {
  assert.equal(requiresGMReroll("blind", false, { kind: "reaction", advantages: 1, disadvantages: 0 }), false);
  assert.equal(requiresGMReroll("blind", false, { kind: "test", advantages: 1, disadvantages: 1 }), false);
});
