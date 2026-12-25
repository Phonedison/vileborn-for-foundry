import type Item from "@client/documents/item.mjs";
import { getItemDefaultImage } from "../config/system.ts";
import type { VilebornActor } from "../documents/actor.ts";
import { duplicateItem, isAppliedItem, planBackground, type BackgroundChoice } from "../rules/backgrounds.ts";
import { learnedGiftIds } from "../rules/progression.ts";
import { queueCharacterUpdate } from "./character-service.ts";
import { canUseItemDefinition } from "./item-source.ts";

export const applyBackground = (actor: VilebornActor, choice: BackgroundChoice): Promise<void> =>
  queueCharacterUpdate(actor, async () => {
    const before = actor.characterState;
    const next = planBackground(before, actor.items.contents, choice);
    const patch: Record<string, unknown> = {
      "system.personality": next.personality,
      "system.training": next.training,
    };

    for (const key of Object.keys(next.approaches) as (keyof typeof next.approaches)[]) {
      if (before.approaches[key] !== next.approaches[key]) patch[`system.approaches.${key}`] = next.approaches[key];
    }

    for (const key of ["origin", "heritage"] as const) {
      if (before.backgrounds[key] !== next.backgrounds[key]) patch[`system.backgrounds.${key}`] = next.backgrounds[key];
    }

    await actor.update(patch);
  });

export const copyCharacterItem = (actor: VilebornActor, source: Item): Promise<void> =>
  queueCharacterUpdate(actor, async () => {
    if (!source.id || source.parent || !getItemDefaultImage(source.type) || !canUseItemDefinition(source))
      throw new Error("VILEBORN.Background.InvalidSelection");

    if (duplicateItem(actor.items.contents, source)) throw new Error("VILEBORN.Background.DuplicateItem");

    const { name, type, img, system } = source.toObject();
    await actor.createEmbeddedDocuments("Item", [{ name, type, img, system }]);
  });

export const removeCharacterItem = (actor: VilebornActor, id: string): Promise<void> =>
  queueCharacterUpdate(actor, async () => {
    if (!actor.items.get(id)) throw new Error("VILEBORN.Background.InvalidSelection");

    if (isAppliedItem(actor.characterState.backgrounds, id) || learnedGiftIds(actor.characterState).includes(id))
      throw new Error("VILEBORN.Background.AppliedItemLocked");

    await actor.deleteEmbeddedDocuments("Item", [id]);
  });
