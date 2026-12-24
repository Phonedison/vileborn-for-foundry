import assert from "node:assert/strict";
import test from "node:test";
import { isValidSourcePage } from "../src/rules/items/validation.ts";

test("source page accepts null and positive safe integers", () => {
  for (const value of [null, 1, 42, Number.MAX_SAFE_INTEGER]) assert.equal(isValidSourcePage(value), true);
});

test("source page rejects zero, negative and fractional numbers", () => {
  for (const value of [0, -1, -10, 1.5]) assert.equal(isValidSourcePage(value), false);
});

test("source page domain rejects unsafe numbers and nonnumeric inputs", () => {
  for (const value of [NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1, "42", "", undefined, true, {}]) {
    assert.equal(isValidSourcePage(value), false);
  }
});
