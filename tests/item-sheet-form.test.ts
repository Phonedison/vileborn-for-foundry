import assert from "node:assert/strict";
import test from "node:test";
import { parseSourcePage } from "../src/rules/items/sheet-form.ts";

test("item sheet page accepts blank and positive safe decimal integers", () => {
  assert.equal(parseSourcePage(""), null);
  assert.equal(parseSourcePage("  "), null);
  assert.equal(parseSourcePage(" 42 "), 42);
  assert.equal(parseSourcePage("1"), 1);
});

test("item sheet page rejects malformed or out of range input before update", () => {
  for (const value of ["0", "-1", "1.5", "1e2", "0x10", "Infinity", "NaN", "9007199254740992"]) {
    assert.throws(() => parseSourcePage(value));
  }
});
