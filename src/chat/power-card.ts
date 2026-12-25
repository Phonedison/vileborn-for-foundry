import { SYSTEM_ID, SYSTEM_PATH } from "../config/system.ts";
import type { VilebornActor } from "../documents/actor.ts";
import { impulseDifficulty } from "../rules/powers.ts";
import type { PowerActionPreview } from "../services/power-service.ts";
import { parseMessageMode, type MessageMode } from "./visibility.ts";

export const powerActionTitle = (event: PowerActionPreview): string =>
  event.type === "use"
    ? event.power.type === "gift"
      ? "VILEBORN.Power.UseGift"
      : "VILEBORN.Power.UseAbility"
    : event.type === "yield"
      ? "VILEBORN.Power.Yield"
      : "VILEBORN.Power.ResetSession";

export const publishPowerAction = async (
  actor: VilebornActor,
  event: PowerActionPreview,
  mode: MessageMode
): Promise<void> => {
  const messageMode = parseMessageMode(mode);
  const power = event.type === "use" ? event.power : null;
  const content = await foundry.applications.handlebars.renderTemplate(`${SYSTEM_PATH}/templates/chat/power.hbs`, {
    actorName: actor.name ?? "",
    title: powerActionTitle(event),
    power,
    gift: power?.type === "gift",
    yieldImpulse: event.type === "yield",
    impulse: event.type === "yield" ? event.impulse : "",
    heritageMarks: event.powers.heritageMarks,
    giftMarks: event.powers.markedGifts.length,
    impulseTarget: impulseDifficulty(event.powers),
  });
  const message = await foundry.documents.ChatMessage.create(
    {
      speaker: foundry.documents.ChatMessage.getSpeaker({ actor }),
      content,
      flags: {
        [SYSTEM_ID]: { power: { version: 1, type: event.type, itemId: power?.id ?? null, actorUuid: actor.uuid } },
      },
    },
    { messageMode }
  );
  if (!message) throw new Error("Chat message not created");
};
