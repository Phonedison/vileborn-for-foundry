import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  documentSource,
  installCoreContent,
  missingEntries,
  validateCatalog,
} from "../public/scripts/install-content.mjs";
const catalog = JSON.parse(readFileSync(new URL("../content/core/catalog.json", import.meta.url), "utf8"));
const entries = catalog.packs[0].entries;
const doc = (data) => ({ ...structuredClone(data), id: data._id, getFlag: (scope, key) => data.flags?.[scope]?.[key] });

test("installer validates the catalog before accepting any writes", () => {
  assert.equal(validateCatalog(catalog), catalog);
  const invalid = structuredClone(catalog);
  invalid.packs[1].entries[0].id = invalid.packs[0].entries[0].id;
  assert.throws(() => validateCatalog(invalid), /entry/);
  const badPack = structuredClone(catalog);
  badPack.packs[0].type = "Actor";
  assert.throws(() => validateCatalog(badPack), /pack/);
});

test("installer skips existing catalog identity or matching type/slug without overwriting user edits", () => {
  const existing = doc(documentSource(entries[0], "Item"));
  existing.name = "GM's custom name";
  const custom = { id: "custom", type: entries[1].data.type, system: { slug: entries[1].data.system.slug } };
  assert.deepEqual(missingEntries(entries, [existing, custom]), entries.slice(2));
  assert.throws(
    () => missingEntries(entries, [{ id: entries[0].id, type: "gift", system: { slug: "other" } }]),
    /collision/
  );
  assert.equal(existing.name, "GM's custom name");
});

test("installer prepares independent copies with public observer and private GM ownership", () => {
  const item = documentSource(entries[0], "Item", "folder-id");
  assert.equal(item.ownership.default, 2);
  assert.equal(item.folder, "folder-id");
  assert.equal(item.flags.vileborn.catalogKey, `core-pt-br-v1:${entries[0].key}`);
  item.system.personalityOptions.push("custom");
  assert.equal(entries[0].data.system.personalityOptions.length, 7);
  for (const pack of catalog.packs.filter((p) => p.type !== "Item")) {
    assert.equal(documentSource(pack.entries[0], pack.type).ownership.default, 0);
  }
});

const mockWorld = ({ gm = true, failOnce = false } = {}) => {
  const packs = new Map(),
    items = [],
    folders = [];
  const created = [];
  let fail = failOnce;
  const save = (target, data, options) => {
    assert.equal(options.keepId, true);
    const output = data.map(doc);
    if (fail) {
      fail = false;
      target.push(output[0]);
      throw new Error("simulated partial write");
    }
    target.push(...output);
    created.push(...output);
    return output;
  };
  globalThis.game = {
    user: { isGM: gm },
    system: { id: "vileborn" },
    i18n: { lang: "pt-BR", localize: (k) => k },
    packs,
    folders: { contents: folders },
    items: { contents: items, documentClass: { createDocuments: async (data, opts) => save(items, data, opts) } },
  };
  globalThis.foundry = {
    documents: {
      collections: {
        CompendiumCollection: {
          createCompendium: async (metadata) => {
            const docs = [];
            const pack = {
              documentName: metadata.type,
              collection: `world.${metadata.name}`,
              title: metadata.label,
              locked: true,
              ownership: {},
              docs,
              configure: async (change) => {
                Object.assign(pack, change);
              },
              getDocuments: async () => docs,
              documentClass: {
                createDocuments: async (data, opts) => {
                  assert.equal(opts.pack, pack.collection);
                  assert.equal(pack.locked, false);
                  return save(docs, data, opts);
                },
              },
            };
            packs.set(pack.collection, pack);
            return pack;
          },
        },
      },
      Folder: {
        create: async (data) => {
          const folder = doc({ ...data, _id: `folder${folders.length}` });
          folders.push(folder);
          return folder;
        },
      },
    },
  };
  globalThis.ui = { notifications: { info: () => {} } };
  return { packs, items, folders, created };
};

const withWorld = async (options, action) => {
  const keys = ["game", "foundry", "ui"];
  const previous = keys.map((k) => Object.getOwnPropertyDescriptor(globalThis, k));
  const table = console.table;
  console.table = () => {};
  try {
    await action(mockWorld(options));
  } finally {
    console.table = table;
    keys.forEach((k, i) =>
      previous[i] ? Object.defineProperty(globalThis, k, previous[i]) : Reflect.deleteProperty(globalThis, k)
    );
  }
};

test("GM installer creates and locks six native packs, optionally publishes 105 world Items, and is idempotent", async () => {
  await withWorld({}, async ({ packs, items, folders }) => {
    const first = await installCoreContent({ worldItems: true, catalog });
    assert.equal(
      first.reduce((n, p) => n + p.created, 0),
      240
    );
    assert.equal(packs.size, 6);
    assert.equal(items.length, 105);
    assert.equal(folders.length, 4);
    for (const pack of packs.values()) {
      assert.equal(pack.locked, true);
      assert.equal(pack.ownership.PLAYER, pack.documentName === "Item" ? "OBSERVER" : "NONE");
    }
    items[0].name = "Edited by GM";
    const again = await installCoreContent({ worldItems: true, catalog });
    assert.equal(
      again.reduce((n, p) => n + p.created, 0),
      0
    );
    assert.equal(items.length, 105);
    assert.equal(items[0].name, "Edited by GM");
    assert.equal(folders.length, 4);
  });
});

test("partial installation restores the pack lock and can resume without duplicate documents", async () => {
  await withWorld({ failOnce: true }, async ({ packs }) => {
    await assert.rejects(installCoreContent({ catalog }), /partial write/);
    const first = packs.get("world.vileborn-core-origins");
    assert.equal(first.locked, true);
    assert.equal(first.docs.length, 1);
    await installCoreContent({ catalog });
    assert.equal(first.docs.length, 7);
    assert.equal(packs.size, 6);
  });
});

test("installer rejects a player and refuses to populate an existing public GM-only pack", async () => {
  await withWorld({ gm: false }, async ({ packs }) => {
    await assert.rejects(installCoreContent({ catalog }), /GMOnly/);
    assert.equal(packs.size, 0);
  });
  await withWorld({}, async ({ packs }) => {
    await installCoreContent({ catalog });
    const challenge = packs.get("world.vileborn-core-challenges");
    challenge.ownership.PLAYER = "OBSERVER";
    await assert.rejects(installCoreContent({ catalog }), /PrivatePack/);
  });
});

test("both interface languages define every installer message", () => {
  for (const lang of ["en", "pt-BR"]) {
    const t = JSON.parse(readFileSync(new URL(`../public/lang/${lang}.json`, import.meta.url), "utf8")).VILEBORN
      .Catalog;
    for (const key of [
      "GMOnly",
      "Busy",
      "LoadFailed",
      "PackConflict",
      "PrivatePack",
      "Incomplete",
      "WorldItems",
      "Installed",
      "SelectFile",
      "ChooseFile",
      "Import",
      "Cancel",
    ]) {
      assert.ok(t[key]?.trim(), `${lang}.${key}`);
    }
  }
});

test("local file dialog cancellation produces no documents, and selected JSON installs normally", async () => {
  await withWorld({}, async ({ packs }) => {
    foundry.applications = { api: { DialogV2: { wait: async () => null } } };
    assert.equal(await installCoreContent(), null);
    assert.equal(packs.size, 0);
    foundry.applications.api.DialogV2.wait = async () => ({ text: async () => JSON.stringify(catalog) });
    await installCoreContent();
    assert.equal(packs.size, 6);
  });
});
