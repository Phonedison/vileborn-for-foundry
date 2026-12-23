import { defaultMessageMode, MESSAGE_MODES, parseMessageMode, requiresGMReroll, type MessageMode } from "../chat/visibility.ts";
import { KIND_LABELS, publishRoll } from "../chat/roll-card.ts";
import type { Approach } from "../config/approaches.ts";
import { APPROACH_LABELS } from "../config/approaches.ts";
import { SYSTEM_PATH } from "../config/system.ts";
import type { VilebornActor } from "../documents/actor.ts";
import type { RollKind, RollPlan, RollRequest } from "../rules/dice/engine.ts";
import { DARK_THRESHOLDS, DIFFICULTIES } from "../rules/dice/engine.ts";
import { parseRollForm } from "../rules/dice/form.ts";
import { executeRoll } from "../services/roll-service.ts";
import { localize } from "../utils/i18n.ts";
import { notify } from "../utils/notifications.ts";

const { DialogV2 } = foundry.applications.api;

const { renderTemplate } = foundry.applications.handlebars;

const DIFFICULTY_LABELS = [
  "VILEBORN.Roll.Easy",
  "VILEBORN.Roll.Normal",
  "VILEBORN.Roll.Hard",
  "VILEBORN.Roll.VeryHard",
] as const;

const DARK_LABELS = [
  "VILEBORN.Roll.Weak",
  "VILEBORN.Roll.Normal",
  "VILEBORN.Roll.Intense",
] as const;

const busy = new Set<string>();

const chooseReroll = async (
  plan: RollPlan,
  values: readonly number[],
  eligible: readonly number[],
): Promise<number | null> => {
  const content = await renderTemplate(
    `${SYSTEM_PATH}/templates/dialogs/reroll.hbs`,
    {
      mandatory: plan.edge === "disadvantage",
      dice: values.map((natural, index) => ({
        number: index + 1,
        index,
        natural,
        adjusted: natural + plan.totalModifier,
        eligible: eligible.includes(index),
        selected: index === eligible[0],
      })),
    },
  );

  const result: unknown = await DialogV2.wait({
    window: {
      title: localize("VILEBORN.Roll.Reroll"),
    },
    content,
    modal: true,
    rejectClose: false,
    buttons: [
      {
        action: "reroll",
        label: localize("VILEBORN.Roll.Reroll"),
        default: true,
        callback: async (
          _event: PointerEvent | SubmitEvent,
          button: HTMLButtonElement,
        ): Promise<number> => {
          if (!button.form) {
            throw new Error("Missing reroll form");
          }

          const value = new FormData(button.form).get("index");

          if (typeof value !== "string" || !value.trim()) {
            throw new Error("Missing reroll selection");
          }

          const index = Number(value);

          if (
            !Number.isSafeInteger(index) ||
            index < 0 ||
            !eligible.includes(index)
          ) {
            throw new Error("Invalid reroll selection");
          }

          return index;
        },
      },
      {
        action: "cancel",
        label: localize(
          plan.edge === "advantage"
            ? "VILEBORN.Roll.Keep"
            : "VILEBORN.Roll.FirstEligible",
        ),
        callback: async (): Promise<null> => null,
      },
    ],
  });

  return typeof result === "number" ? result : null;
};

export const openRollDialog = async (
  actor: VilebornActor,
  approach: Approach,
  kind: RollKind,
): Promise<void> => {
  if (!actor.isOwner) {
    notify.error("VILEBORN.Error.Permission");
    return;
  }

  if (!actor.canAct) {
    notify.warn("VILEBORN.State.OutOfPlay");
    return;
  }

  if (busy.has(actor.uuid)) return;

  busy.add(actor.uuid);

  try {
    const state = actor.characterState;
    const reaction = kind === "reaction";
    const dark = kind === "dark";

    const preferredMode = defaultMessageMode(game.settings.get("core", "messageMode"));
    const modeLabels = {
      public: "VILEBORN.Roll.ModePublic",
      gm: "VILEBORN.Roll.ModeGM",
      blind: "VILEBORN.Roll.ModeBlind",
      self: "VILEBORN.Roll.ModeSelf",
    } as const;

    const content = await renderTemplate(
      `${SYSTEM_PATH}/templates/dialogs/roll.hbs`,
      {
        modes: MESSAGE_MODES.map((value) => ({
          value, label: modeLabels[value], selected: value === preferredMode,
        })),
        approachLabel: APPROACH_LABELS[approach],
        faces: state.approaches[approach],
        reaction,
        dark,
        personality: state.personality.join(", "),
        training: state.training.join(", "),
        canPersonality:
          !reaction &&
          state.personality.length > 0 &&
          !actor.isFeatureBlocked("personality"),
        canTraining:
          !reaction &&
          state.training.length > 0 &&
          !actor.isFeatureBlocked("training"),
        conditionPenalty: reaction ? 0 : actor.getConditionModifier(approach),
        difficulties: DIFFICULTIES.map((value, i) => ({
          value,
          label: DIFFICULTY_LABELS[i],
          selected: value === 5,
        })),
        thresholds: DARK_THRESHOLDS.map((value, i) => ({
          value,
          label: DARK_LABELS[i],
          selected: value === 6,
        })),
      },
    );

    const result: unknown = await DialogV2.wait({
      window: {
        title: localize(KIND_LABELS[kind]),
      },
      content,
      modal: true,
      rejectClose: false,
      buttons: [
        {
          action: "roll",
          label: localize("VILEBORN.Roll.Roll"),
          default: true,
          callback: async (
            _event: PointerEvent | SubmitEvent,
            button: HTMLButtonElement,
          ): Promise<Record<string, FormDataEntryValue>> => {
            if (!button.form) throw new Error("Missing roll form");

            return Object.fromEntries(new FormData(button.form));
          },
        },

        {
          action: "cancel",
          label: localize("VILEBORN.Roll.CancelRoll"),
          callback: async (): Promise<null> => null,
        },
      ],
    });

    if (!result || typeof result !== "object") return;

    const data = result as Record<string, unknown>;

    let request: RollRequest;
    let mode: MessageMode;
    try {
      request = parseRollForm(approach, kind, data);
      mode = parseMessageMode(data.messageMode);
    } catch {
      notify.error("VILEBORN.Error.InvalidRollInput");
      return;
    }

    if (!actor.isOwner) {
      notify.error("VILEBORN.Error.Permission");
      return;
    }

    if (!actor.canAct) {
      notify.warn("VILEBORN.State.OutOfPlay");
      return;
    }

    if (requiresGMReroll(mode, game.user?.isGM === true, request)) {
      notify.warn("VILEBORN.Roll.BlindRerollNotice");
      return;
    }

    const execution = await executeRoll(actor.characterState, request, {
      roll: async (faces, count) => {
        const roll = await new foundry.dice.Roll(
          `${count}d${faces}`,
        ).evaluate();

        return {
          values: roll.dice.flatMap((die) =>
            die.results.filter((r) => r.active !== false).map((r) => r.result),
          ),
          record: roll,
        };
      },
      chooseReroll,
    });

    if (!actor.isOwner) {
      notify.error("VILEBORN.Error.Permission");
      return;
    }

    await publishRoll(actor, execution, mode);
  } catch (error: unknown) {
    console.error("vileborn | Roll failed", error);
    notify.error("VILEBORN.Error.Roll");
  } finally {
    busy.delete(actor.uuid);
  }
};
