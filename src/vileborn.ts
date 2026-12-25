import { vilebornAPI } from "./api.ts";
import { VilebornChallengeData } from "./data/challenge-data.ts";
import { VilebornChallengeSheet } from "./sheets/challenge-sheet.ts";
import { registerRollCardHook } from "./chat/roll-card.ts";
import { ACTOR_TYPES, ITEM_TYPES, SYSTEM_ID } from "./config/system.ts";
import { VilebornCharacterData } from "./data/character-data.ts";
import { VilebornAbilityData } from "./data/items/ability-data.ts";
import { VilebornGiftData } from "./data/items/gift-data.ts";
import { VilebornHeritageData } from "./data/items/heritage-data.ts";
import { VilebornItemData } from "./data/items/item-data.ts";
import { VilebornOriginData } from "./data/items/origin-data.ts";
import { VilebornActor } from "./documents/actor.ts";
import { VilebornItem } from "./documents/item.ts";
import { VilebornCharacterSheet } from "./sheets/character-sheet.ts";
import { VilebornItemSheet } from "./sheets/items/item-sheet.ts";
import "./styles/vileborn.scss";

Hooks.once("init", () => {
  registerRollCardHook();
  console.info(`${SYSTEM_ID} | Initializing system`);
  CONFIG.Actor.documentClass = VilebornActor;
  CONFIG.Actor.dataModels[ACTOR_TYPES.character] = VilebornCharacterData;
  CONFIG.Actor.dataModels[ACTOR_TYPES.challenge] = VilebornChallengeData;

  CONFIG.Item.documentClass = VilebornItem;
  for (const type of Object.values(ITEM_TYPES)) CONFIG.Item.dataModels[type] = VilebornItemData;

  CONFIG.Item.dataModels[ITEM_TYPES.origin] = VilebornOriginData;
  CONFIG.Item.dataModels[ITEM_TYPES.heritage] = VilebornHeritageData;
  CONFIG.Item.dataModels[ITEM_TYPES.ability] = VilebornAbilityData;
  CONFIG.Item.dataModels[ITEM_TYPES.gift] = VilebornGiftData;

  foundry.documents.collections.Actors.registerSheet(SYSTEM_ID, VilebornCharacterSheet, {
    types: [ACTOR_TYPES.character],
    makeDefault: true,
    label: "VILEBORN.Actor.character",
  });

  foundry.documents.collections.Actors.registerSheet(SYSTEM_ID, VilebornChallengeSheet, {
    types: [ACTOR_TYPES.challenge], makeDefault: true, label: "VILEBORN.Challenge.Title",
  });

  foundry.documents.collections.Items.registerSheet(SYSTEM_ID, VilebornItemSheet, {
    types: Object.values(ITEM_TYPES),
    makeDefault: true,
    label: "VILEBORN.ItemSheet.Label",
  });
});

Hooks.once("ready", () => {
  Object.assign(game.system, { api: vilebornAPI });
});
