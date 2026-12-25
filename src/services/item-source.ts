import type Item from "@client/documents/item.mjs";
import { SYSTEM_ID } from "../config/system.ts";

export const canUseItemDefinition = (item: Item): boolean => {
  if (item.isOwner) return true;
  if (typeof game === "undefined" || !game.user || typeof item.getFlag !== "function") return false;
  const key: unknown = item.getFlag(SYSTEM_ID, "catalogKey");
  return typeof key === "string" && key.startsWith("core-pt-br-v1:") && item.testUserPermission(game.user, "OBSERVER");
};
