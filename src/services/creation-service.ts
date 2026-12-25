import type Item from "@client/documents/item.mjs";
import type { VilebornActor } from "../documents/actor.ts";
import { canCreateCharacter, planCreation, type CreationChoice } from "../rules/creation.ts";
import { queueCharacterUpdate } from "./character-service.ts";
import { canUseItemDefinition, itemSourceId } from "./item-source.ts";

export const creationSources = (items: readonly Item[]) =>
  items.filter((item) => !!itemSourceId(item) && canUseItemDefinition(item));

export const previewCreation = (actor: VilebornActor, sources: readonly Item[], choice: CreationChoice) => {
  const available = creationSources(sources);

  const definitions = available.map((item) => ({
    id: itemSourceId(item),
    type: item.type,
    name: item.name,
    system: item.system,
  }));

  const plan = planCreation(actor.characterState, actor.items.contents.length, definitions, choice);

  const sourceSnapshot = plan.ids.map((id) => {
    const source = available.find((item) => itemSourceId(item) === id);
    if (!source) throw new Error("VILEBORN.Background.InvalidSelection");
    const { name, type, img, system } = source.toObject();
    return { name, type, img, system };
  });
  return { ...plan, sourceSnapshot };
};

export const completeCreation = (
  actor: VilebornActor,
  sources: () => readonly Item[] | Promise<readonly Item[]>,
  choice: CreationChoice,
  expected: string
): Promise<void> =>
  queueCharacterUpdate(actor, async () => {
    const available = creationSources(await sources());
    if (!actor.isOwner) throw new Error("VILEBORN.Error.Permission");
    const beforeState = JSON.stringify(actor.characterState);
    const plan = previewCreation(actor, available, choice);

    if (JSON.stringify(plan) !== expected) throw new Error("VILEBORN.Creation.Changed");

    const originals = plan.ids.map((id) => {
      const source = available.find((item) => itemSourceId(item) === id);

      if (!source) throw new Error("VILEBORN.Background.InvalidSelection");

      const { name, type, img, system } = source.toObject();

      return { name, type, img, system };
    });

    const beforeIds = new Set(actor.items.contents.map((item) => item.id));
    const createdIds: string[] = [];

    try {
      const created = await actor.createEmbeddedDocuments("Item", originals);

      for (const item of created) if (item.id) createdIds.push(item.id);

      if (
        createdIds.length !== 4 ||
        created.length !== originals.length ||
        created.some((item, i) => !("type" in item) || item.type !== originals[i]?.type)
      ) {
        throw new Error("VILEBORN.Creation.Changed");
      }

      if (!actor.isOwner) throw new Error("VILEBORN.Error.Permission");

      if (
        !canCreateCharacter(actor.characterState, 0) ||
        JSON.stringify(actor.characterState) !== beforeState ||
        actor.items.contents.length !== 4 ||
        new Set(createdIds).size !== 4 ||
        createdIds.some((id) => beforeIds.has(id) || !actor.items.get(id))
      )
        throw new Error("VILEBORN.Creation.Changed");

      if (plan.ids.some((id) => !available.some((item) => itemSourceId(item) === id && canUseItemDefinition(item))))
        throw new Error("VILEBORN.Background.InvalidSelection");

      const origin = createdIds[0]!,
        ability = createdIds[1]!,
        heritage = createdIds[2]!,
        gift = createdIds[3]!;

      const backgrounds = {
        origin: { ...plan.next.backgrounds.origin, itemId: origin, powerId: ability },
        heritage: { ...plan.next.backgrounds.heritage, itemId: heritage, powerId: gift },
      };

      await actor.update({
        name: plan.name,
        "system.distinguishingMark": plan.distinguishingMark,
        "system.pastEvent": plan.pastEvent,
        "system.approaches": plan.next.approaches,
        "system.personality": plan.next.personality,
        "system.training": plan.next.training,
        "system.backgrounds": backgrounds,
      });
    } catch (error) {
      const state = actor.characterState;

      if (!state.backgrounds.origin.itemId && !state.backgrounds.heritage.itemId) {
        const rollback = createdIds.filter((id) => !beforeIds.has(id) && actor.items.get(id));

        if (rollback.length) {
          try {
            await actor.deleteEmbeddedDocuments("Item", rollback);
          } catch (cleanupError) {
            console.error("vileborn | Creation rollback failed", cleanupError);
            throw new Error("VILEBORN.Creation.Recovery");
          }
        }

        if (actor.items.contents.some((item) => !beforeIds.has(item.id))) throw new Error("VILEBORN.Creation.Recovery");
      } else throw new Error("VILEBORN.Creation.Recovery");
      throw error;
    }
  });
