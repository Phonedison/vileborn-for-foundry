import type Item from "@client/documents/item.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { vilebornAPI } from "../src/api.ts";
import type { VilebornActor } from "../src/documents/actor.ts";
import { createCharacterState } from "../src/rules/character.ts";
import { completeCreation, previewCreation } from "../src/services/creation-service.ts";
import { canUseItemDefinition, discoverItemDefinitions, itemSourceId } from "../src/services/item-source.ts";

const root = new URL("../", import.meta.url);
const readJson = (name: string) => JSON.parse(readFileSync(new URL(name, root), "utf8"));

const withGame = async (value: unknown, run: () => void | Promise<void>) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "game");
  Object.defineProperty(globalThis, "game", { configurable: true, value });
  try {
    await run();
  } finally {
    if (previous) Object.defineProperty(globalThis, "game", previous);
    else Reflect.deleteProperty(globalThis, "game");
  }
};

const item = (id: string, slug: string, extra: Record<string, unknown> = {}): Item => {
  const data = {
    id,
    type: "gift",
    name: slug,
    img: "icons/svg/book.svg",
    system: { slug },
    parent: null,
    documentName: "Item",
    isOwner: true,
    ...extra,
  };
  return {
    ...data,
    getFlag: () => undefined,
    testUserPermission: () => true,
    toObject: () => ({ name: data.name, type: data.type, img: data.img, system: structuredClone(data.system) }),
    ...extra,
  } as unknown as Item;
};

const pack = (name: string, options: { visible?: boolean; permitted?: boolean; kind?: string } = {}) => {
  let reads = 0;
  const documents: Item[] = [];
  return {
    documentName: options.kind ?? "Item",
    title: name,
    visible: options.visible ?? true,
    permitted: options.permitted ?? true,
    documents,
    get reads() {
      return reads;
    },
    testUserPermission(_user: unknown, level: string) {
      return this.permitted && level === "OBSERVER";
    },
    async getDocuments() {
      reads++;
      return documents;
    },
  };
};

const fromPack = (p: ReturnType<typeof pack>, id: string, slug: string, extra: Record<string, unknown> = {}) => {
  const doc = item(id, slug, {
    compendium: p,
    uuid: `Compendium.test.${p.title}.Item.${id}`,
    isOwner: false,
    ...extra,
  });
  p.documents.push(doc);
  return doc;
};

test("system manifest requires no modules and ships no editorial catalog or installer", () => {
  const manifest = readJson("public/system.json");
  assert.equal(manifest.version, "0.11.0");
  assert.deepEqual(manifest.packs ?? [], []);
  assert.deepEqual(manifest.relationships?.requires ?? [], []);
  assert.equal(existsSync(new URL("content/core/catalog.json", root)), false);
  assert.equal(existsSync(new URL("public/scripts/install-content.mjs", root)), false);
  for (const lang of ["en", "pt-BR"]) assert.equal(readJson(`public/lang/${lang}.json`).VILEBORN.Catalog, undefined);
  assert.equal(vilebornAPI.apiVersion, 1);
  assert.equal(vilebornAPI.systemId, "vileborn");
  assert.equal(vilebornAPI.items.discover, discoverItemDefinitions);
  assert.ok(Object.isFrozen(vilebornAPI.items));
});

test("generic world sharing requires Observer access and preserves existing catalog flags", async () => {
  await withGame({ user: {} }, () => {
    const shared = item("s", "shared", {
      isOwner: false,
      getFlag: (_scope: string, key: string) => key === "shareDefinition",
    });
    const legacy = item("l", "legacy", {
      isOwner: false,
      getFlag: (_scope: string, key: string) => (key === "catalogKey" ? "core-pt-br-v1:gift-legacy" : undefined),
    });
    assert.equal(canUseItemDefinition(shared), true);
    assert.equal(canUseItemDefinition(legacy), true);
    assert.equal(canUseItemDefinition(item("n", "private", { isOwner: false })), false);
    assert.equal(
      canUseItemDefinition(
        item("s", "shared", { isOwner: false, getFlag: () => true, testUserPermission: () => false })
      ),
      false
    );
    assert.equal(canUseItemDefinition(item("e", "embedded", { parent: {} })), false);
    assert.equal(canUseItemDefinition(item("x", "unsupported", { type: "other" })), false);
    assert.equal(canUseItemDefinition(item("o", "own")), true);
  });
});

test("discovery works in a module-free world with only manually created definitions", async () => {
  const world = [item("a", "custom-a"), item("b", "custom-b")];
  await withGame({ user: {}, items: { contents: world }, packs: { contents: [] }, modules: new Map() }, async () => {
    assert.deepEqual(await discoverItemDefinitions(), world);
    assert.deepEqual(world.map(itemSourceId), ["a", "b"]);
  });
});

test("discovery skips private packs, private documents and non-Item packs; world copies take precedence", async () => {
  const publicPack = pack("public");
  const hidden = pack("hidden", { visible: false });
  const denied = pack("denied", { permitted: false });
  const actorPack = pack("actors", { kind: "Actor" });
  const world = item("a", "same");
  fromPack(publicPack, "a", "same");
  const good = fromPack(publicPack, "b", "other");
  fromPack(publicPack, "c", "private", { testUserPermission: () => false });
  const inaccessible = fromPack(hidden, "d", "hidden", { isOwner: true });
  fromPack(denied, "e", "denied");
  await withGame(
    { user: {}, items: { contents: [world] }, packs: { contents: [publicPack, hidden, denied, actorPack] } },
    async () => {
      assert.deepEqual(await discoverItemDefinitions(), [world, good]);
      assert.equal(publicPack.reads, 1);
      assert.equal(hidden.reads + denied.reads + actorPack.reads, 0);
      assert.equal(canUseItemDefinition(inaccessible), false);
      publicPack.permitted = false;
      assert.equal(canUseItemDefinition(good), false);
      assert.deepEqual(await discoverItemDefinitions(), [world]);
    }
  );
});

test("compendium source IDs are distinct even when document IDs collide across packs", async () => {
  const first = pack("one"),
    second = pack("two");
  const a = fromPack(first, "sameId", "first");
  const b = fromPack(second, "sameId", "second");
  await withGame({ user: {}, items: { contents: [] }, packs: { contents: [first, second] } }, async () => {
    assert.deepEqual(await discoverItemDefinitions(), [a, b]);
    assert.notEqual(itemSourceId(a), itemSourceId(b));
  });
});

test("a failed accessible pack cannot prevent using locally authored world definitions", async () => {
  const good = item("a", "world");
  const broken = {
    ...pack("broken"),
    getDocuments: async () => {
      throw new Error("simulated failure");
    },
  };
  await withGame({ user: {}, items: { contents: [good] }, packs: { contents: [broken] } }, async () => {
    const warn = console.warn;
    try {
      console.warn = () => {};
      assert.deepEqual(await discoverItemDefinitions(), [good]);
    } finally {
      console.warn = warn;
    }
  });
});

test("creation uses full compendium UUIDs, commits embedded IDs, and rechecks changes", async () => {
  const p = pack("backgrounds"),
    q = pack("powers");
  const o = fromPack(p, "duplicate-id", "origin", {
    type: "origin",
    system: { slug: "origin", approachImprovements: ["reason", "precision"], abilityReferences: ["ability"] },
  });
  const a = fromPack(q, "duplicate-id", "ability", {
    type: "ability",
    system: { slug: "ability", originReference: "origin" },
  });
  const h = fromPack(p, "h", "heritage", {
    type: "heritage",
    system: {
      slug: "heritage",
      approachImprovements: ["reason", "will"],
      giftReferences: ["gift"],
      impulse: "Impulse",
    },
  });
  const g = fromPack(q, "g", "gift", { system: { slug: "gift", heritageReference: "heritage" } });
  const state = createCharacterState();
  const docs: { id: string; type: string }[] = [];
  let patch: Record<string, unknown> = {};
  const actor = {
    uuid: "Actor.modular-test",
    isOwner: true,
    get characterState() {
      return structuredClone(state);
    },
    items: { contents: docs, get: (id: string) => docs.find((d) => d.id === id) },
    async createEmbeddedDocuments(_type: string, data: { type: string }[]) {
      const created = data.map((d, i) => ({ ...d, id: `embedded-${i}` }));
      docs.push(...created);
      return created;
    },
    async update(data: Record<string, unknown>) {
      patch = data;
    },
  } as unknown as VilebornActor;
  await withGame({ user: {}, items: { contents: [] }, packs: { contents: [p, q] } }, async () => {
    const choice = {
      name: "New",
      distinguishingMark: "",
      pastEvent: "",
      origin: { itemId: itemSourceId(o), powerId: itemSourceId(a), personality: "Brave", training: "Craft" },
      heritage: { itemId: itemSourceId(h), powerId: itemSourceId(g), personality: "Quiet", training: "Lore" },
    };
    const expected = JSON.stringify(previewCreation(actor, await discoverItemDefinitions(), choice));
    q.permitted = false;
    await assert.rejects(completeCreation(actor, discoverItemDefinitions, choice, expected), /InvalidSelection/);
    assert.equal(docs.length, 0);
    q.permitted = true;
    await completeCreation(actor, discoverItemDefinitions, choice, expected);
    assert.equal(docs.length, 4);
    assert.equal((patch["system.backgrounds"] as typeof state.backgrounds).origin.powerId, "embedded-1");
    assert.equal((patch["system.backgrounds"] as typeof state.backgrounds).heritage.powerId, "embedded-3");
  });
});

test("public API refuses to copy definitions to Challenge Actors", async () => {
  const challenge = { type: "challenge", isOwner: true } as unknown as VilebornActor;
  await assert.rejects(vilebornAPI.items.copyToCharacter(challenge, item("a", "gift")), /InvalidSelection/);
});
