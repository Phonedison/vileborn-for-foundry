export const SYSTEM_ID = "vileborn";

export const SYSTEM_PATH = `systems/${SYSTEM_ID}`;

export const ACTOR_TYPES = { character: "character", challenge: "challenge" } as const;

export const ITEM_TYPES = {
  origin: "origin",
  heritage: "heritage",
  ability: "ability",
  gift: "gift",
} as const;

export type VilebornItemType = (typeof ITEM_TYPES)[keyof typeof ITEM_TYPES];

export const isVilebornItemType = (type: unknown): type is VilebornItemType =>
  typeof type === "string" && Object.hasOwn(ITEM_TYPES, type);
