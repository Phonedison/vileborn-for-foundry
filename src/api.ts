import type Item from "@client/documents/item.mjs";
import { ACTOR_TYPES, SYSTEM_ID } from "./config/system.ts";
import type { VilebornActor } from "./documents/actor.ts";
import { copyCharacterItem } from "./services/background-service.ts";
import { canUseItemDefinition, discoverItemDefinitions, itemSourceId } from "./services/item-source.ts";

export const vilebornAPI = Object.freeze({
  apiVersion: 1,
  systemId: SYSTEM_ID,
  items: Object.freeze({
    discover: discoverItemDefinitions,
    canUse: canUseItemDefinition,
    sourceId: itemSourceId,
    async copyToCharacter(actor: VilebornActor, item: Item): Promise<void> {
      if (actor.type !== ACTOR_TYPES.character) throw new Error("VILEBORN.Background.InvalidSelection");
      await copyCharacterItem(actor, item);
    },
  }),
});
