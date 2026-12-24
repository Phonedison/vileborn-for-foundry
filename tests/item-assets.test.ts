import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";

import { getItemDefaultImage, ITEM_DEFAULT_IMAGES, ITEM_TYPES, SYSTEM_PATH } from "../src/config/system.ts";

test("default artwork maps every item type to an exported emblem", () => {
  assert.deepEqual(Object.keys(ITEM_DEFAULT_IMAGES).sort(), Object.values(ITEM_TYPES).sort());

  for (const type of Object.values(ITEM_TYPES)) {
    const path = getItemDefaultImage(type);

    assert.ok(path, `Missing default artwork for ${type}`);

    assert.equal(path, ITEM_DEFAULT_IMAGES[type]);
    assert.equal(path, `${SYSTEM_PATH}/assets/items/categories/${type}.webp`);

    assert.ok(existsSync(new URL(`../public/assets/items/categories/${type}.webp`, import.meta.url)));
    assert.ok(existsSync(new URL(`../public/assets/items/categories/${type}-thumb.webp`, import.meta.url)));
  }
});

test("unknown item types fall back rather than resolving inherited properties", () => {
  const invalidTypes: readonly unknown[] = ["unknown", "constructor", "__proto__", null, undefined, 1];

  for (const type of invalidTypes) {
    assert.equal(getItemDefaultImage(type), undefined);
  }
});
