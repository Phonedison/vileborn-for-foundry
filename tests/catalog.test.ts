import type Item from "@client/documents/item.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { APPROACHES } from "../src/config/approaches.ts";
import { getItemDefaultImage } from "../src/config/system.ts";
import { validAbilityAutomation, validAbilityFrequency } from "../src/rules/abilities/validation.ts";
import { matchesPower } from "../src/rules/backgrounds.ts";
import { defaultChallenge, parseChallengeDefinition, type ChallengeState } from "../src/rules/challenges.ts";
import { createCharacterState } from "../src/rules/character.ts";
import { planCreation } from "../src/rules/creation.ts";
import { validGiftAutomation, validGiftFrequency } from "../src/rules/gifts/validation.ts";
import { isValidSourcePage } from "../src/rules/items/validation.ts";
import { validContentSlug, validOriginImprovements } from "../src/rules/origins/validation.ts";
import { canUseItemDefinition } from "../src/services/item-source.ts";

interface Entry {
  key: string;
  id: string;
  data: { name: string; type?: string; img?: string; system?: Record<string, unknown>; pages?: unknown[] };
}

interface Pack {
  name: string;
  type: string;
  entries: Entry[];
}

const catalog = JSON.parse(readFileSync(new URL("../content/core/catalog.json", import.meta.url), "utf8")) as {
  schemaVersion: number;
  source: { language: string };
  packs: Pack[];
};

const items = catalog.packs
  .filter((p) => p.type === "Item")
  .flatMap((p) => p.entries)
  .map((e) => ({
    id: e.id,
    type: e.data.type!,
    name: e.data.name,
    system: e.data.system!,
    img: e.data.img,
  }));

const backgrounds = items.filter((i) => i.type === "origin" || i.type === "heritage");

test("core catalog contains all seven backgrounds per category, 91 powers, 24 challenges and six setting journals", () => {
  assert.equal(catalog.schemaVersion, 1);
  assert.equal(catalog.source.language, "pt-BR");
  assert.deepEqual(
    catalog.packs.map((p) => p.entries.length),
    [7, 7, 28, 63, 24, 6]
  );
  const entries = catalog.packs.flatMap((p) => p.entries);
  assert.equal(new Set(entries.map((e) => e.id)).size, entries.length);
  assert.equal(new Set(entries.map((e) => e.key)).size, entries.length);

  assert.ok(entries.every((e) => /^[A-Za-z0-9]{16}$/.test(e.id)));
});

test("all core item definitions use valid source pages, art, traits, slugs and power metadata", () => {
  for (const item of items) {
    const s = item.system;
    assert.equal(item.img, getItemDefaultImage(item.type));
    assert.ok(validContentSlug(s.slug), item.name);
    assert.ok(typeof s.description === "string" && s.description.startsWith("<p>"), item.name);
    const source = s.source as { book: string; page: number; version: string };
    assert.equal(source.book, "core");
    assert.equal(source.version, "1.0");
    assert.ok(isValidSourcePage(source.page) && source.page >= 28 && source.page <= 83, item.name);
    if (item.type === "origin" || item.type === "heritage") {
      assert.ok(validOriginImprovements(s.approachImprovements));
      assert.equal((s.approachImprovements as unknown[]).length, 2);
      for (const key of ["personalityOptions", "trainingOptions"]) {
        const options = s[key] as string[];
        assert.equal(options.length, 7, `${item.name}: ${key}`);
        assert.equal(new Set(options).size, options.length);
        assert.ok(options.every((v) => v.trim()));
      }
      if (item.type === "heritage") assert.ok(typeof s.impulse === "string" && s.impulse.trim());
    } else {
      const mode = (s.frequency as { mode: string }).mode;
      if (item.type === "ability") {
        assert.ok(validAbilityFrequency(mode) && validAbilityAutomation(s.automation));
      } else {
        assert.ok(validGiftFrequency(mode) && validGiftAutomation(s.automation));
        assert.ok(typeof s.sideEffect === "string" && s.sideEffect.trim(), item.name);
      }
    }
  }
});

test("all catalog power references resolve reciprocally and are scoped by background", () => {
  for (const background of backgrounds) {
    const powers = items.filter((power) => matchesPower(background, power));
    assert.equal(powers.length, background.type === "origin" ? 4 : 9, background.name);
    const references = background.system[background.type === "origin" ? "abilityReferences" : "giftReferences"];
    assert.deepEqual(
      powers.map((p) => p.system.slug),
      references
    );
  }
  for (const power of items.filter((i) => i.type === "ability" || i.type === "gift")) {
    assert.equal(backgrounds.filter((b) => matchesPower(b, power)).length, 1, power.name);
  }
  const refuges = items.filter((i) => i.name === "Refúgio Seguro");
  assert.equal(refuges.length, 2);
  assert.notEqual(refuges[0]!.system.slug, refuges[1]!.system.slug);
});

test("creation assistant can preview every combination of the seven core origins and heritages", () => {
  for (const origin of backgrounds.filter((b) => b.type === "origin")) {
    for (const heritage of backgrounds.filter((b) => b.type === "heritage")) {
      const state = createCharacterState();
      const plan = planCreation(state, 0, items, {
        name: "Catalog test",
        distinguishingMark: "",
        pastEvent: "",
        origin: {
          itemId: origin.id,
          powerId: items.find((p) => matchesPower(origin, p))!.id,
          personality: "Origin personality",
          training: "Origin training",
        },
        heritage: {
          itemId: heritage.id,
          powerId: items.find((p) => matchesPower(heritage, p))!.id,
          personality: "Heritage personality",
          training: "Heritage training",
        },
      });
      assert.equal(plan.ids.length, 4);
      assert.equal(plan.next.backgrounds.heritage.impulse, heritage.system.impulse);
      assert.deepEqual(state, createCharacterState());
    }
  }
});

test("all 24 challenge definitions round-trip through the challenge form validation and start without progress", () => {
  const challenges = catalog.packs.find((p) => p.type === "Actor")!.entries;
  for (const entry of challenges) {
    const state = entry.data.system as unknown as ChallengeState;
    const form: Record<string, string> = {
      goal: String(state.goal),
      category: state.category,
      description: state.description,
      specialRules: state.specialRules,
      setbackGuide: state.setbackGuide,
      reference: state.reference,
      darkness: state.darkness ? "on" : "",
      triggers: state.triggers.map((t) => `${t.at}: ${t.text}`).join("\n"),
      effects: state.effects.map((e) => `${e.at}${e.exact ? "" : "+"}: ${e.text}`).join("\n"),
    };
    for (const a of APPROACHES) form[a] = String(state.modifiers[a]);
    const parsed = parseChallengeDefinition(defaultChallenge(), (key) => form[key]);
    assert.deepEqual(parsed, state, entry.data.name);
    assert.equal(state.manual, 0);
    assert.equal(state.round, 1);
    assert.deepEqual(state.contributions, []);
  }
});

test("catalog observer permission is limited to tagged public definitions, not arbitrary custom Items", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "game");
  Object.defineProperty(globalThis, "game", { configurable: true, value: { user: {} } });
  try {
    const mock = (isOwner: boolean, key: string | undefined, allowed: boolean) =>
      ({
        isOwner,
        getFlag: () => key,
        testUserPermission: (_user: unknown, level: string) => allowed && level === "OBSERVER",
      }) as unknown as Item;
    assert.equal(canUseItemDefinition(mock(true, undefined, false)), true);
    assert.equal(canUseItemDefinition(mock(false, "core-pt-br-v1:origin-burgues", true)), true);
    assert.equal(canUseItemDefinition(mock(false, "core-pt-br-v1:origin-burgues", false)), false);
    assert.equal(canUseItemDefinition(mock(false, undefined, true)), false);
    assert.equal(canUseItemDefinition(mock(false, "other", true)), false);
  } finally {
    if (original) Object.defineProperty(globalThis, "game", original);
    else Reflect.deleteProperty(globalThis, "game");
  }
});
