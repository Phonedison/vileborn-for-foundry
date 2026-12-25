export const SYSTEM_ID = "vileborn";

export const SYSTEM_PATH = `systems/${SYSTEM_ID}`;

export const ACTOR_TYPES = { character: "character", challenge: "challenge" } as const;

export const ITEM_TYPES = {
  origin: "origin",
  heritage: "heritage",
  ability: "ability",
  gift: "gift",
} as const;

export const ITEM_DEFAULT_IMAGES = {
  origin: "systems/vileborn/assets/items/categories/origin.webp",
  heritage: "systems/vileborn/assets/items/categories/heritage.webp",
  ability: "systems/vileborn/assets/items/categories/ability.webp",
  gift: "systems/vileborn/assets/items/categories/gift.webp",
} as const;

export type VilebornItemType = (typeof ITEM_TYPES)[keyof typeof ITEM_TYPES];

export type ItemDefaultImage = (typeof ITEM_DEFAULT_IMAGES)[VilebornItemType];

export const getItemDefaultImage = (type: unknown): ItemDefaultImage | undefined => {
  if (typeof type !== "string" || !Object.hasOwn(ITEM_DEFAULT_IMAGES, type)) return undefined;
  return ITEM_DEFAULT_IMAGES[type as VilebornItemType];
};
