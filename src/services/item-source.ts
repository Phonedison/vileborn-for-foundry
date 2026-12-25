import type Item from "@client/documents/item.mjs";
import { isVilebornItemType, SYSTEM_ID } from "../config/system.ts";
import { duplicateItem } from "../rules/backgrounds.ts";

export const itemSourceId = (item: Item): string =>
  item.inCompendium || item.pack ? (item.pack ? (item.uuid ?? "") : "") : (item.id ?? "");

export const canUseItemDefinition = (item: Item): boolean => {
  if (!item.id || item.parent || !isVilebornItemType(item.type)) {
    return false;
  }

  const user = typeof game === "undefined" ? undefined : game.user;

  if (item.inCompendium || item.pack) {
    if (!user || !item.pack) return false;

    const pack = game.packs?.get(item.pack);

    return (
      !!pack &&
      pack.documentName === "Item" &&
      pack.testUserPermission(user, "OBSERVER") &&
      item.testUserPermission(user, "OBSERVER")
    );
  }

  if (item.isOwner) return true;

  if (!user || typeof item.getFlag !== "function") {
    return false;
  }

  const shared = item.getFlag(SYSTEM_ID, "shareDefinition") === true;
  const legacy: unknown = item.getFlag(SYSTEM_ID, "catalogKey");

  return (
    (shared || (typeof legacy === "string" && legacy.startsWith("core-pt-br-v1:"))) &&
    item.testUserPermission(user, "OBSERVER")
  );
};

export const discoverItemDefinitions = async (): Promise<Item[]> => {
  if (typeof game === "undefined" || !game.user) return [];

  const user = game.user;
  const result: Item[] = [];
  const seen = new Set<string>();

  const add = (item: Item) => {
    if (!canUseItemDefinition(item)) return;

    const id = itemSourceId(item);

    if (!id || seen.has(id) || duplicateItem(result, item)) {
      return;
    }

    seen.add(id);
    result.push(item);
  };

  const packs = (game.packs?.contents ?? []).filter(
    (pack) => pack.documentName === "Item" && pack.testUserPermission(user, "OBSERVER")
  );

  const loaded = await Promise.all(
    packs.map(async (pack) => {
      try {
        return { pack, documents: await pack.getDocuments() };
      } catch (error) {
        console.warn(`${SYSTEM_ID} | Unable to read an accessible Item compendium`, error);
        return { pack, documents: [] };
      }
    })
  );

  if (game.user !== user) return [];
  for (const item of game.items?.contents ?? []) add(item);
  for (const { pack, documents } of loaded) {
    for (const document of documents) {
      if (document.documentName !== "Item") continue;
      const item = document as Item;
      if (item.pack && game.packs?.get(item.pack) === pack) add(item);
    }
  }

  return result;
};
