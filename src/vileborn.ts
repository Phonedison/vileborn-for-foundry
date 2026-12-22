import { ACTOR_TYPES, SYSTEM_ID } from "@/config/system";
import { VilebornCharacterData } from "./data/character-data";
import { VilebornCharacterSheet } from "./sheets/character-sheet";
import "./styles/vileborn.scss";

Hooks.once("init", () => {
  console.info(`${SYSTEM_ID} | Initializing system`);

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
