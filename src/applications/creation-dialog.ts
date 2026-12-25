import type Item from "@client/documents/item.mjs";
import { APPROACHES, APPROACH_LABELS } from "../config/approaches.ts";
import { SYSTEM_PATH } from "../config/system.ts";
import type { VilebornActor } from "../documents/actor.ts";
import { backgroundApproaches, matchesPower, traitOptions } from "../rules/backgrounds.ts";
import { canCreateCharacter, type CreationChoice } from "../rules/creation.ts";
import { completeCreation, previewCreation } from "../services/creation-service.ts";
import { discoverItemDefinitions, itemSourceId } from "../services/item-source.ts";
import { localize } from "../utils/i18n.ts";

const { DialogV2 } = foundry.applications.api;

const { renderTemplate } = foundry.applications.handlebars;

const title = () => localize("VILEBORN.Creation.Title");

const text = (data: FormData, name: string): string => {
  const value = data.get(name);
  return typeof value === "string" ? value : "";
};

const options = (items: readonly Item[]) =>
  items.map((item) => {
    const pack = item.pack ? game.packs?.get(item.pack) : undefined;

    return {
      id: itemSourceId(item),
      name: pack ? `${item.name} — ${pack.title}` : item.name,
    };
  });

const prompt = async (template: string, context: Record<string, unknown>): Promise<FormData | null> => {
  const content = await renderTemplate(`${SYSTEM_PATH}/templates/dialogs/${template}.hbs`, context);

  const result: unknown = await DialogV2.wait({
    window: { title: title() },
    content,
    modal: true,
    rejectClose: false,
    buttons: [
      {
        action: "next",
        label: localize("VILEBORN.Creation.Next"),
        default: true,
        callback: async (_event: PointerEvent | SubmitEvent, button: HTMLButtonElement): Promise<FormData> => {
          if (!button.form) throw new Error("VILEBORN.Background.InvalidSelection");
          return new FormData(button.form);
        },
      },
      { action: "cancel", label: localize("VILEBORN.Creation.Cancel"), callback: async () => null },
    ],
  });

  return result instanceof FormData ? result : null;
};

export const openCreationDialog = async (actor: VilebornActor): Promise<void> => {
  if (!actor.isOwner || !canCreateCharacter(actor.characterState, actor.items.contents.length))
    throw new Error("VILEBORN.Creation.NotFresh");

  const sources = await discoverItemDefinitions();

  const backgrounds = (kind: string) =>
    sources.filter((item) => item.type === kind && sources.some((power) => matchesPower(item, power)));

  const origins = backgrounds("origin"),
    heritages = backgrounds("heritage");

  if (!origins.length || !heritages.length) throw new Error("VILEBORN.Creation.MissingSources");

  const characterData = actor.characterData.toObject();

  const selected = await prompt("creation-backgrounds", {
    origins: options(origins),
    heritages: options(heritages),
    name: actor.name,
    distinguishingMark: String(foundry.utils.getProperty(characterData, "distinguishingMark") ?? ""),
    pastEvent: String(foundry.utils.getProperty(characterData, "pastEvent") ?? ""),
  });

  if (!selected) return;

  const origin = origins.find((item) => itemSourceId(item) === text(selected, "origin"));
  const heritage = heritages.find((item) => itemSourceId(item) === text(selected, "heritage"));

  if (!origin?.id || !heritage?.id) throw new Error("VILEBORN.Background.InvalidSelection");

  const card = (item: Item, kind: string) => ({
    kind,
    name: item.name,
    improvements: backgroundApproaches(item).map((id) => APPROACH_LABELS[id]),
    personalities: traitOptions(item, "personality"),
    trainings: traitOptions(item, "training"),
    powers: options(sources.filter((power) => matchesPower(item, power))),
  });

  const details = await prompt("creation-choices", { cards: [card(origin, "origin"), card(heritage, "heritage")] });
  if (!details) return;

  const choice: CreationChoice = {
    name: text(selected, "name"),
    distinguishingMark: text(selected, "distinguishingMark"),
    pastEvent: text(selected, "pastEvent"),
    origin: {
      itemId: itemSourceId(origin),
      powerId: text(details, "originPower"),
      personality: text(details, "originPersonality"),
      training: text(details, "originTraining"),
    },
    heritage: {
      itemId: itemSourceId(heritage),
      powerId: text(details, "heritagePower"),
      personality: text(details, "heritagePersonality"),
      training: text(details, "heritageTraining"),
    },
  };

  const plan = previewCreation(actor, await discoverItemDefinitions(), choice);

  const content = await renderTemplate(`${SYSTEM_PATH}/templates/dialogs/creation-review.hbs`, {
    name: plan.name,
    distinguishingMark: plan.distinguishingMark,
    pastEvent: plan.pastEvent,
    origin: plan.next.backgrounds.origin,
    heritage: plan.next.backgrounds.heritage,
    personality: plan.next.personality,
    training: plan.next.training,
    approaches: APPROACHES.map((id) => ({ label: APPROACH_LABELS[id], die: plan.next.approaches[id] })),
  });

  const confirmed = await DialogV2.confirm({ window: { title: title() }, content, modal: true, rejectClose: false });

  if (confirmed === true) await completeCreation(actor, discoverItemDefinitions, choice, JSON.stringify(plan));
};
