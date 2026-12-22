import { registerRollCardHook } from "./chat/roll-card.ts";
import { ACTOR_TYPES, SYSTEM_ID } from "./config/system.ts";
import { VilebornCharacterData } from "./data/character-data.ts";
import { VilebornActor } from "./documents/actor.ts";
import { VilebornCharacterSheet } from "./sheets/character-sheet.ts";
import "./styles/vileborn.scss";
Hooks.once("init", () => {
  registerRollCardHook();
  console.info(`${SYSTEM_ID} | Initializing system`);
  CONFIG.Actor.documentClass = VilebornActor;
  CONFIG.Actor.dataModels[ACTOR_TYPES.character] = VilebornCharacterData;
  foundry.documents.collections.Actors.registerSheet(
    SYSTEM_ID,
    VilebornCharacterSheet,
    {
      types: [ACTOR_TYPES.character],
      makeDefault: true,
      label: "VILEBORN.Actor.character",
    },
  );
});
