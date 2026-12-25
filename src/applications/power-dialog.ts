import { powerActionTitle, publishPowerAction } from "../chat/power-card.ts";
import { defaultMessageMode, MESSAGE_MODES, parseMessageMode } from "../chat/visibility.ts";
import { SYSTEM_PATH } from "../config/system.ts";
import type { VilebornActor } from "../documents/actor.ts";
import { impulseDifficulty } from "../rules/powers.ts";
import { commitPowerAction, previewPowerAction, type PowerAction } from "../services/power-service.ts";
import { localize } from "../utils/i18n.ts";
import { notify } from "../utils/notifications.ts";

const { DialogV2 } = foundry.applications.api;
const { renderTemplate } = foundry.applications.handlebars;
const busy = new Set<string>();

export const openPowerDialog = async (actor: VilebornActor, action: PowerAction): Promise<void> => {
  if (!actor.isOwner) throw new Error("VILEBORN.Error.Permission");
  if (busy.has(actor.uuid)) return;
  busy.add(actor.uuid);
  try {
    const isGM = () => game.user?.isGM === true;
    const preview = previewPowerAction(actor, action, isGM());
    const expected = JSON.stringify(preview);
    const power = preview.type === "use" ? preview.power : null;
    const preferred = defaultMessageMode(game.settings.get("core", "messageMode"));
    const modeLabels = {
      public: "VILEBORN.Roll.ModePublic",
      gm: "VILEBORN.Roll.ModeGM",
      blind: "VILEBORN.Roll.ModeBlind",
      self: "VILEBORN.Roll.ModeSelf",
    } as const;
    const title = powerActionTitle(preview);
    const description = power
      ? await foundry.applications.ux.TextEditor.enrichHTML(power.description, { secrets: false })
      : "";
    const content = await renderTemplate(`${SYSTEM_PATH}/templates/dialogs/power.hbs`, {
      title,
      power,
      description,
      frequencyLabel: power ? `VILEBORN.ItemSheet.FrequencyModes.${power.frequency}` : "",
      confirmLabel:
        preview.type === "use"
          ? "VILEBORN.Power.ConfirmUse"
          : preview.type === "yield"
            ? "VILEBORN.Power.ConfirmYield"
            : "VILEBORN.Power.ConfirmReset",
      yieldImpulse: preview.type === "yield",
      impulse: preview.impulse,
      beforeTarget: impulseDifficulty(preview.before),
      afterTarget: impulseDifficulty(preview.powers),
      modes: MESSAGE_MODES.map((value) => ({ value, label: modeLabels[value], selected: value === preferred })),
    });
    const result: unknown = await DialogV2.wait({
      window: { title: localize(title) },
      content,
      modal: true,
      rejectClose: false,
      buttons: [
        {
          action: "confirm",
          label: localize("VILEBORN.Power.Confirm"),
          default: true,
          callback: async (_event: PointerEvent | SubmitEvent, button: HTMLButtonElement) => {
            if (!button.form) throw new Error("VILEBORN.Power.Changed");
            return parseMessageMode(new FormData(button.form).get("messageMode"));
          },
        },
        { action: "cancel", label: localize("VILEBORN.Creation.Cancel"), callback: async () => null },
      ],
    });
    if (typeof result !== "string") return;
    const mode = parseMessageMode(result);
    const event = await commitPowerAction(actor, action, expected, isGM);
    try {
      await publishPowerAction(actor, event, mode);
    } catch (error) {
      console.error("vileborn | Power action saved but chat publication failed", error);
      notify.warn("VILEBORN.Power.ChatFailed");
    }
  } finally {
    busy.delete(actor.uuid);
  }
};
