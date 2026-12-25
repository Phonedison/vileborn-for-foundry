import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

import { isVilebornItemType, ITEM_TYPES } from "../src/config/system.ts";

const root = new URL("../", import.meta.url);

test("all declared Item types are valid independently of artwork", () => {
  for (const type of Object.values(ITEM_TYPES)) assert.equal(isVilebornItemType(type), true);
});

test("unknown item types cannot resolve inherited properties", () => {
  const invalidTypes: readonly unknown[] = ["unknown", "constructor", "__proto__", null, undefined, 1];
  for (const type of invalidTypes) assert.equal(isVilebornItemType(type), false);
});

test("old category URLs remain valid and share only neutral compatibility placeholders", () => {
  for (const suffix of [".webp", "-thumb.webp"]) {
    const files = Object.values(ITEM_TYPES).map((type) =>
      readFileSync(new URL(`public/assets/items/categories/${type}${suffix}`, root))
    );
    for (const file of files) {
      assert.ok(file.length > 0 && file.length < 10_000);
      assert.deepEqual(file, files[0]);
      assert.equal(file.toString("ascii", 0, 4), "RIFF");
      assert.equal(file.toString("ascii", 8, 12), "WEBP");
    }
  }
  const glyphs = Object.values(ITEM_TYPES).map((type) =>
    readFileSync(new URL(`public/assets/icons/categories/category-${type}.svg`, root), "utf8")
  );
  for (const glyph of glyphs) {
    assert.equal(glyph, glyphs[0]);
    assert.match(glyph, /<svg /);
  }
  assert.equal(existsSync(new URL("docs/design/", root)), false);
});

test("new Items delegate artwork to Foundry and preserve explicit images", async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "foundry");
  class NativeItem {
    static getDefaultArtwork(data: { type?: string; img?: string }) {
      return { img: `native:${data.type ?? "unknown"}` };
    }
  }
  Object.defineProperty(globalThis, "foundry", { configurable: true, value: { documents: { Item: NativeItem } } });
  try {
    const { VilebornItem } = await import("../src/documents/item.ts");
    const artwork = VilebornItem.getDefaultArtwork as (data: { type: string; img?: string }) => { img?: string };
    for (const type of Object.values(ITEM_TYPES)) {
      assert.deepEqual(artwork.call(VilebornItem, { type }), { img: `native:${type}` });
      assert.deepEqual(artwork.call(VilebornItem, { type, img: "world/custom.webp" }), { img: "world/custom.webp" });
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "foundry", previous);
    else Reflect.deleteProperty(globalThis, "foundry");
  }
});
