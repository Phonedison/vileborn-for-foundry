import { KIND_LABELS, publishRoll } from "../chat/roll-card.ts";
import {
  defaultMessageMode,
  MESSAGE_MODES,
  parseMessageMode,
  requiresGMReroll,
  type MessageMode,
} from "../chat/visibility.ts";
import type { Approach } from "../config/approaches.ts";
import { APPROACH_LABELS } from "../config/approaches.ts";
import { SYSTEM_PATH } from "../config/system.ts";
import type { VilebornActor } from "../documents/actor.ts";
import type { RollKind, RollPlan, RollRequest } from "../rules/dice/engine.ts";
import { DARK_THRESHOLDS, DIFFICULTIES } from "../rules/dice/engine.ts";
import { parseRollForm } from "../rules/dice/form.ts";
import { planHeritageExploration, validateImpulseResistance } from "../rules/powers.ts";
import { reserveHeritageRoll, snapshotImpulseRoll } from "../services/power-service.ts";
import { executeRoll } from "../services/roll-service.ts";
import { localize } from "../utils/i18n.ts";
import { notify } from "../utils/notifications.ts";
import { chooseKeep } from "./keep-dialog.ts";

const { DialogV2 } = foundry.applications.api;

const { renderTemplate } = foundry.applications.handlebars;

const DIFFICULTY_LABELS = [
  "VILEBORN.Roll.Easy",
  "VILEBORN.Roll.Normal",
  "VILEBORN.Roll.Hard",
  "VILEBORN.Roll.VeryHard",
] as const;

const DARK_LABELS = ["VILEBORN.Roll.Weak", "VILEBORN.Roll.Normal", "VILEBORN.Roll.Intense"] as const;

const busy = new Set<string>();

const chooseReroll = async (
  plan: RollPlan,
  values: readonly number[],
  eligible: readonly number[],
  heritageDie?: number | null
): Promise<number | null> => {
  const content = await renderTemplate(`${SYSTEM_PATH}/templates/dialogs/reroll.hbs`, {
    mandatory: plan.edge === "disadvantage",
    heritageDie:
      plan.heritage && typeof heritageDie === "number"
        ? { natural: heritageDie, adjusted: heritageDie + plan.totalModifier }
        : null,
    dice: values.map((natural, index) => ({
      number: index + 1,
      index,
      natural,
      adjusted: natural + plan.totalModifier,
      eligible: eligible.includes(index),
      selected: index === eligible[0],
    })),
  });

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
        callback: async (_event: PointerEvent | SubmitEvent, button: HTMLButtonElement): Promise<number> => {
          if (!button.form) {
            throw new Error("Missing reroll form");
          }

          const value = new FormData(button.form).get("index");

          if (typeof value !== "string" || !value.trim()) {
            throw new Error("Missing reroll selection");
          }

          const index = Number(value);

          if (!Number.isSafeInteger(index) || index < 0 || !eligible.includes(index)) {
            throw new Error("Invalid reroll selection");
          }

          return index;
        },
      },
      {
        action: "cancel",
        label: localize(plan.edge === "advantage" ? "VILEBORN.Roll.Keep" : "VILEBORN.Roll.FirstEligible"),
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
  purpose?: "heritage" | "impulse",
  challenge?: { uuid: string; modifier: number; tableDarkness: boolean; isCurrent: () => boolean }
): Promise<void> => {
  if (challenge && (game.user?.isGM !== true || purpose || kind === "reaction" || !challenge.isCurrent())) return;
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
  let markSpent = false;

  try {
    const state = actor.characterState;
    const reaction = kind === "reaction";
    const dark = kind === "dark";
    const heritage = purpose === "heritage";
    const impulse = purpose === "impulse";

    if ((heritage && !dark) || (impulse && (!reaction || approach !== "will")))
      throw new Error("VILEBORN.Power.Changed");

    const exploration = heritage ? planHeritageExploration(state) : null;
    const impulseTarget = impulse ? validateImpulseResistance(state) : null;
    const expectedPowers = JSON.stringify(state.powers);
    const title = heritage ? "VILEBORN.Power.Explore" : impulse ? "VILEBORN.Power.Resist" : KIND_LABELS[kind];

    const preferredMode = defaultMessageMode(game.settings.get("core", "messageMode"));
    const modeLabels = {
      public: "VILEBORN.Roll.ModePublic",
      gm: "VILEBORN.Roll.ModeGM",
      blind: "VILEBORN.Roll.ModeBlind",
      self: "VILEBORN.Roll.ModeSelf",
    } as const;

    const content = await renderTemplate(`${SYSTEM_PATH}/templates/dialogs/roll.hbs`, {
      modes: MESSAGE_MODES.map((value) => ({
        value,
        label: modeLabels[value],
        selected: value === preferredMode,
      })),
      approachLabel: APPROACH_LABELS[approach],
      faces: state.approaches[approach],
      reaction,
      challenge: challenge ? { modifier: challenge.modifier, tableDarkness: challenge.tableDarkness } : undefined,
      resourceNotes: reaction ? [] : state.social.resources,
      dark,
      heritage,
      impulse,
      heritageThreshold: exploration?.threshold,
      nextHeritageMarks: exploration?.powers.heritageMarks,
      impulseTarget,
      impulseText: impulse ? state.backgrounds.heritage.impulse : "",
      personality: state.personality.join(", "),
      training: state.training.join(", "),
      canPersonality: !reaction && state.personality.length > 0 && !actor.isFeatureBlocked("personality"),
      canTraining: !reaction && state.training.length > 0 && !actor.isFeatureBlocked("training"),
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
    });

    const result: unknown = await DialogV2.wait({
      window: {
        title: localize(title),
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
            button: HTMLButtonElement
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
      if (challenge?.tableDarkness) data.darkness = "6";
      if (exploration) data.darkness = String(exploration.threshold);
      if (impulseTarget !== null) data.difficulty = String(impulseTarget);

      request = {
        ...parseRollForm(approach, kind, data),
        ...(heritage ? { heritage: true } : {}),
        ...(impulse ? { impulse: true } : {}),
      };

      if (challenge) {
        if (game.user?.isGM !== true) throw new Error("VILEBORN.Error.Permission");
        const difficulty = request.difficulty + challenge.modifier;
        if (!Number.isSafeInteger(difficulty)) throw new Error("Invalid challenge difficulty");
        request = { ...request, difficulty, ...(challenge.tableDarkness ? { challengeTable: true } : {}) };
      }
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

    if (challenge && (game.user?.isGM !== true || !challenge.isCurrent()))
      throw new Error("VILEBORN.Challenge.Changed");

    if (requiresGMReroll(mode, game.user?.isGM === true, request)) {
      notify.warn("VILEBORN.Roll.BlindRerollNotice");
      return;
    }

    if (
      mode === "blind" &&
      game.user?.isGM !== true &&
      kind !== "reaction" &&
      actor.characterState.progression.stage > 1
    ) {
      notify.warn("VILEBORN.Progression.BlindKeep");
      return;
    }
    let rollState = actor.characterState;
    if (heritage) {
      rollState = await reserveHeritageRoll(actor, request, state.powers.heritageMarks);
      markSpent = true;
    } else if (impulse) {
      rollState = await snapshotImpulseRoll(actor, request, expectedPowers);
    }

    if (!actor.isOwner) throw new Error("VILEBORN.Error.Permission");
    const blindPlayer = mode === "blind" && game.user?.isGM !== true;
    if (blindPlayer && request.kind !== "reaction" && rollState.progression.stage > 1) {
      if (markSpent) notify.warn("VILEBORN.Power.ExplorationSpent");
      else notify.warn("VILEBORN.Progression.BlindKeep");
      return;
    }
    const execution = await executeRoll(rollState, request, {
      roll: async (faces, count) => {
        const roll = await new foundry.dice.Roll(`${count}d${faces}`).evaluate();

        return {
          values: roll.dice.flatMap((die) => die.results.filter((r) => r.active !== false).map((r) => r.result)),
          record: roll,
        };
      },
      chooseReroll: (...args) => {
        if (mode === "blind" && game.user?.isGM !== true) throw new Error("VILEBORN.Error.Permission");
        return chooseReroll(...args);
      },
      chooseKeep: (...args) => {
        if (mode === "blind" && game.user?.isGM !== true) throw new Error("VILEBORN.Error.Permission");
        return chooseKeep(...args);
      },
    });

    if (!actor.isOwner) {
      if (markSpent) notify.warn("VILEBORN.Power.ExplorationSpent");
      else notify.error("VILEBORN.Error.Permission");
      return;
    }

    if (challenge && (game.user?.isGM !== true || !challenge.isCurrent()))
      throw new Error("VILEBORN.Challenge.Changed");
    await publishRoll(actor, execution, mode, challenge?.uuid);
  } catch (error: unknown) {
    const key = error instanceof Error ? error.message : "";
    if (markSpent) {
      console.error("vileborn | Heritage roll failed after reserving mark", error);
      notify.warn("VILEBORN.Power.ExplorationSpent");
    } else if (
      key.startsWith("VILEBORN.Power.") ||
      key === "VILEBORN.Challenge.Changed" ||
      key === "VILEBORN.State.OutOfPlay" ||
      key === "VILEBORN.Error.Permission"
    ) {
      notify.warn(key);
    } else {
      console.error("vileborn | Roll failed", error);
      notify.error("VILEBORN.Error.Roll");
    }
  } finally {
    busy.delete(actor.uuid);
  }
};
