import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ITEM_TYPES } from "../src/config/system.ts";

const readJson = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

const manifest = readJson("../public/system.json");

test("item subtype registry matches the manifest", () => {
  const types = Object.values(ITEM_TYPES);
  assert.equal(new Set(types).size, 4);
  assert.deepEqual(Object.keys(manifest.documentTypes.Item).sort(), [...types].sort());
  assert.deepEqual(types.sort(), ["ability", "gift", "heritage", "origin"]);
});

test("every item description is declared for server sanitization", () => {
  for (const type of Object.values(ITEM_TYPES)) {
    assert.deepEqual(manifest.documentTypes.Item[type].htmlFields, ["description"]);
  }
});

test("all item subtypes have localized document labels", () => {
  for (const language of manifest.languages) {
    const labels = readJson(`../public/${language.path}`).TYPES.Item;
    assert.deepEqual(Object.keys(labels).sort(), Object.values(ITEM_TYPES).sort());
    for (const label of Object.values(labels)) {
      assert.ok(typeof label === "string" && label.trim().length > 0);
    }
  }
});

test("manifest version matches package and lockfile versions", () => {
  assert.equal(manifest.version, readJson("../package.json").version);
  const lock = readJson("../package-lock.json");
  assert.equal(manifest.version, lock.version);
  assert.equal(manifest.version, lock.packages[""].version);
});
