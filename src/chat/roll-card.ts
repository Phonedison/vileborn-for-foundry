import { chooseKeep } from "../applications/keep-dialog.ts";
import { APPROACH_LABELS } from "../config/approaches.ts";
import { SYSTEM_ID, SYSTEM_PATH } from "../config/system.ts";
import { VilebornActor } from "../documents/actor.ts";
import { challengeProgress, compareOpposition, contributionFromRoll } from "../rules/challenges.ts";
import { keepOptions, selectKept } from "../rules/dice/engine.ts";
import { applyBondToOutcome, bondSupportDice } from "../rules/social.ts";
import { commitChallengeAction } from "../services/challenge-service.ts";
import type { RollExecution } from "../services/roll-service.ts";
import { commitSocialAction } from "../services/social-service.ts";
import { notify } from "../utils/notifications.ts";
import { parseRollCardData, type RollCardData } from "./roll-card-data.ts";
import { parseMessageMode, type MessageMode } from "./visibility.ts";

export const KIND_LABELS = {
  test: "VILEBORN.Roll.Test",
  reaction: "VILEBORN.Roll.Reaction",
  dark: "VILEBORN.Roll.Dark",
} as const;

const EDGE_LABELS = {
  neutral: "VILEBORN.Roll.Neutral",
  advantage: "VILEBORN.Roll.Advantage",
  disadvantage: "VILEBORN.Roll.Disadvantage",
} as const;

interface SerializedRoll {
  toJSON(): object;
}

const renderCard = (data: RollCardData): Promise<string> => {
  const { actorName, plan, outcome, original } = data;

  return foundry.applications.handlebars.renderTemplate(`${SYSTEM_PATH}/templates/chat/roll.hbs`, {
    actorName,
    bondHistory: data.bondHistory ?? [],
    kindLabel: plan.heritage
      ? "VILEBORN.Power.Explore"
      : plan.impulse
        ? "VILEBORN.Power.Resist"
        : KIND_LABELS[plan.kind],
    approachLabel: APPROACH_LABELS[plan.approach],
    edgeLabel: EDGE_LABELS[plan.edge],
    ...plan,
    ...outcome,
    reaction: plan.kind === "reaction",
    dark: plan.kind === "dark",
    heritageAdjusted:
      plan.heritage && outcome.darknessResult !== null ? outcome.darknessResult + plan.totalModifier : null,
    heritageKept: !!plan.heritage && (outcome.keptDice ?? [outcome.kept]).some((d) => d.index === plan.count),
    dice: outcome.dice.map((d) => ({
      ...d,
      number: d.index + 1,
      original: original[d.index],
      kept: (outcome.keptDice ?? [outcome.kept]).some((k) => k.index === d.index),
      rerolled: outcome.reroll?.index === d.index,
    })),
  });
};

export const publishRoll = async (
  actor: VilebornActor,
  execution: RollExecution<SerializedRoll>,
  mode: MessageMode,
  challengeUuid?: string
): Promise<void> => {
  const messageMode = parseMessageMode(mode);
  const data = parseRollCardData({
    version: 1,
    actorUuid: actor.uuid,
    actorName: actor.name ?? "",
    plan: execution.plan,
    outcome: execution.outcome,
    original: execution.original,
    ...(challengeUuid ? { challengeUuid } : {}),
  });
  if (!data) throw new Error("Invalid roll card data");

  const content = await renderCard(data);

  const message = await foundry.documents.ChatMessage.create(
    {
      speaker: foundry.documents.ChatMessage.getSpeaker({ actor }),
      content,
      rolls: execution.records.map((roll) => JSON.stringify(roll.toJSON())),
      flags: { [SYSTEM_ID]: { roll: data } },
    },
    { messageMode }
  );

  if (!message) throw new Error("Chat message not created");
};

const cardBusy = new Set<string>();
const isGM = (): boolean => game.user?.isGM === true;
const eligibleSupporters = (data: RollCardData) =>
  (game.actors?.contents ?? []).flatMap((actor) => {
    if (!(actor instanceof VilebornActor) || actor.type !== "character" || !actor.isOwner || !actor.uuid) return [];
    const uuid = actor.uuid;
    return bondSupportDice(actor.characterState, uuid, data.actorUuid, data.outcome).map((die) => ({
      uuid,
      name: actor.name,
      ...die,
      number: die.index + 1,
      value: JSON.stringify([uuid, die.index, die.strength]),
    }));
  });

const readRollCard = (message: foundry.documents.ChatMessage): RollCardData | null =>
  message.isContentVisible ? parseRollCardData(message.getFlag(SYSTEM_ID, "roll")) : null;

const useBondOnCard = async (message: foundry.documents.ChatMessage): Promise<void> => {
  const messageUuid = message.uuid;
  if (!messageUuid || !isGM() || !message.isContentVisible || cardBusy.has(messageUuid)) return;
  cardBusy.add(messageUuid);

  let spent = false;
  try {
    const data = readRollCard(message);
    if (!data) throw new Error("VILEBORN.Social.Changed");

    const expected = JSON.stringify(data);
    if (JSON.stringify(readRollCard(message)) !== expected) throw new Error("VILEBORN.Social.Changed");

    const choices = eligibleSupporters(data);
    if (!choices.length) throw new Error("VILEBORN.Social.NoSupport");

    const content = await foundry.applications.handlebars.renderTemplate(`${SYSTEM_PATH}/templates/dialogs/bond.hbs`, {
      choices,
    });

    const result: unknown = await foundry.applications.api.DialogV2.wait({
      window: { title: game.i18n.localize("VILEBORN.Social.Support") },
      content,
      modal: true,
      rejectClose: false,
      buttons: [
        {
          action: "confirm",
          label: game.i18n.localize("VILEBORN.Power.Confirm"),
          default: true,
          callback: async (_event: PointerEvent | SubmitEvent, button: HTMLButtonElement): Promise<FormData> => {
            if (!button.form) throw new Error("VILEBORN.Social.Invalid");
            return new FormData(button.form);
          },
        },
        { action: "cancel", label: game.i18n.localize("VILEBORN.Creation.Cancel"), callback: async () => null },
      ],
    });

    if (result === null || result === undefined) return;
    if (!(result instanceof FormData)) throw new Error("VILEBORN.Social.Invalid");

    const selection = result.get("choice");
    if (typeof selection !== "string" || !selection) throw new Error("VILEBORN.Social.Invalid");

    if (!isGM() || !message.isContentVisible || JSON.stringify(readRollCard(message)) !== expected)
      throw new Error("VILEBORN.Social.Changed");

    const choice = eligibleSupporters(data).find((c) => c.value === selection);
    const supporter = game.actors?.contents.find((a) => a.uuid === choice?.uuid);

    if (!choice || !(supporter instanceof VilebornActor)) throw new Error("VILEBORN.Social.Changed");

    let outcome = applyBondToOutcome(data.plan, data.outcome, choice.index, choice.strength);

    const keep = keepOptions(data.plan, outcome.dice, outcome.darknessResult);

    if (keep.length > 1) {
      const count = await chooseKeep(data.plan, outcome, keep);
      if (count !== null) outcome = selectKept(data.plan, outcome, count);
    }

    const next: RollCardData = {
      ...data,
      outcome,
      bondHistory: [
        ...(data.bondHistory ?? []),
        { supporter: supporter.name ?? "", index: choice.index + 1, before: choice.before, after: choice.strength },
      ],
    };

    const updatedContent = await renderCard(next);

    if (!isGM() || !message.isContentVisible || JSON.stringify(readRollCard(message)) !== expected)
      throw new Error("VILEBORN.Social.Changed");
    await commitSocialAction(
      supporter,
      { type: "spendBond", targetUuid: data.actorUuid, strength: choice.strength },
      isGM
    );
    spent = true;
    if (JSON.stringify(readRollCard(message)) !== expected) throw new Error("VILEBORN.Social.Changed");
    await message.update({ content: updatedContent, [`flags.${SYSTEM_ID}.roll`]: next });
  } catch (error) {
    if (spent) {
      console.error("vileborn | Bond spent but roll card update failed", error);
      notify.warn("VILEBORN.Social.ChatFailed");
    } else {
      const key = error instanceof Error ? error.message : "";
      if (key.startsWith("VILEBORN.Social.") || key === "VILEBORN.Error.Permission") notify.warn(key);
      else {
        console.error("vileborn | Bond support failed", error);
        notify.error("VILEBORN.Error.Update");
      }
    }
  } finally {
    cardBusy.delete(messageUuid);
  }
};

const selectTarget = async (
  title: string,
  hint: string,
  label: string,
  choices: { id: string; name: string }[],
  record = false
): Promise<{ id: string; counts: boolean } | null> => {
  const content = await foundry.applications.handlebars.renderTemplate(
    `${SYSTEM_PATH}/templates/dialogs/challenge-target.hbs`,
    { hint, label, choices, record }
  );
  const result: unknown = await foundry.applications.api.DialogV2.wait({
    window: { title: game.i18n.localize(title) },
    content,
    modal: true,
    rejectClose: false,
    buttons: [
      {
        action: "confirm",
        label: game.i18n.localize("VILEBORN.Power.Confirm"),
        default: true,
        callback: async (_event: PointerEvent | SubmitEvent, button: HTMLButtonElement) =>
          button.form ? new FormData(button.form) : null,
      },
      { action: "cancel", label: game.i18n.localize("VILEBORN.Creation.Cancel"), callback: async () => null },
    ],
  });
  if (!(result instanceof FormData)) return null;
  const id = result.get("choice");
  return typeof id === "string" && choices.some((c) => c.id === id)
    ? { id, counts: result.get("counts") === "on" }
    : null;
};

const recordChallenge = async (message: foundry.documents.ChatMessage): Promise<void> => {
  const uuid = message.uuid;
  if (!uuid || !isGM() || !message.isContentVisible || cardBusy.has(uuid)) return;
  cardBusy.add(uuid);
  try {
    const data = readRollCard(message);
    if (!data || data.plan.kind === "reaction") return;
    const expected = JSON.stringify(data);
    const candidates = (game.actors?.contents ?? []).flatMap((actor) => {
      if (
        !(actor instanceof VilebornActor) ||
        actor.type !== "challenge" ||
        !actor.isOwner ||
        !actor.id ||
        (data.challengeUuid && data.challengeUuid !== actor.uuid)
      )
        return [];
      const s = actor.challengeState;
      return [
        {
          actor,
          id: actor.id,
          name: `${actor.name ?? ""} (${challengeProgress(s)}/${s.goal})`,
          expected: JSON.stringify(s),
        },
      ];
    });
    if (!candidates.length) {
      notify.warn("VILEBORN.Challenge.NoTargets");
      return;
    }
    const selection = await selectTarget(
      "VILEBORN.Challenge.Record",
      "VILEBORN.Challenge.RecordHint",
      "VILEBORN.Challenge.Title",
      candidates.map(({ id, name }) => ({ id, name })),
      true
    );
    if (!selection) return;
    const candidate = candidates.find((c) => c.id === selection.id);
    if (!candidate || !isGM() || !message.isContentVisible || JSON.stringify(readRollCard(message)) !== expected)
      throw new Error("VILEBORN.Challenge.Changed");
    await commitChallengeAction(
      candidate.actor,
      {
        type: "record",
        entry: contributionFromRoll(
          uuid,
          data.plan.kind,
          data.outcome,
          data.plan.challengeTable === true,
          selection.counts
        ),
      },
      isGM,
      candidate.expected
    );
    notify.info("VILEBORN.Challenge.Recorded");
    await candidate.actor.sheet?.render(true);
  } catch (error) {
    const key = error instanceof Error ? error.message : "";
    if (key.startsWith("VILEBORN.Challenge.") || key === "VILEBORN.Error.Permission") notify.warn(key);
    else {
      console.error("vileborn | Challenge record failed", error);
      notify.error("VILEBORN.Error.Update");
    }
  } finally {
    cardBusy.delete(uuid);
  }
};

const compareCard = async (message: foundry.documents.ChatMessage): Promise<void> => {
  if (!isGM() || !message.isContentVisible) return;
  try {
    const data = readRollCard(message);
    if (!data || data.plan.kind === "reaction") return;
    const expected = JSON.stringify(data);
    const candidates = (game.messages?.contents ?? []).flatMap((other) => {
      if (!other.id || other.id === message.id || !other.isContentVisible) return [];
      const roll = readRollCard(other);
      if (!roll || roll.actorUuid === data.actorUuid || roll.plan.kind === "reaction") return [];
      return [
        {
          other,
          roll,
          id: other.id,
          name: `${roll.actorName} — ${roll.plan.objective || game.i18n.localize(KIND_LABELS[roll.plan.kind])} (${roll.outcome.kept.adjusted})`,
        },
      ];
    });
    if (!candidates.length) {
      notify.warn("VILEBORN.Challenge.NoOpposition");
      return;
    }
    const selection = await selectTarget(
      "VILEBORN.Challenge.Opposition",
      "VILEBORN.Challenge.OppositionHint",
      "VILEBORN.Challenge.Opposition",
      candidates.map(({ id, name }) => ({ id, name }))
    );
    if (!selection) return;
    const candidate = candidates.find((c) => c.id === selection.id);
    if (
      !candidate ||
      !isGM() ||
      !message.isContentVisible ||
      !candidate.other.isContentVisible ||
      JSON.stringify(readRollCard(message)) !== expected ||
      JSON.stringify(readRollCard(candidate.other)) !== JSON.stringify(candidate.roll)
    )
      throw new Error("VILEBORN.Challenge.Changed");
    const result = compareOpposition(data.outcome, candidate.roll.outcome);
    const content = await foundry.applications.handlebars.renderTemplate(
      `${SYSTEM_PATH}/templates/dialogs/opposition-result.hbs`,
      {
        contenders: [data.actorName, candidate.roll.actorName].map((name, i) => ({
          name,
          value: result.values[i],
          winner: result.winners.includes(i),
        })),
        tie: result.winners.length === 2,
      }
    );
    await foundry.applications.api.DialogV2.wait({
      window: { title: game.i18n.localize("VILEBORN.Challenge.Opposition") },
      content,
      modal: true,
      rejectClose: false,
      buttons: [
        {
          action: "ok",
          label: game.i18n.localize("VILEBORN.Power.Confirm"),
          default: true,
          callback: async () => null,
        },
      ],
    });
  } catch (error) {
    console.error("vileborn | Opposition failed", error);
    notify.warn("VILEBORN.Challenge.Changed");
  }
};

export const registerRollCardHook = (): void => {
  Hooks.on("renderChatMessageHTML", (message: unknown, html: unknown): void => {
    if (!(message instanceof foundry.documents.ChatMessage) || !(html instanceof HTMLElement)) {
      return;
    }

    if (!message.isContentVisible) return;

    const data = readRollCard(message);
    if (!data) return;

    const target = html.matches(".message-content") ? html : html.querySelector<HTMLElement>(".message-content");
    const existingCard = html.matches(".vileborn-roll-card")
      ? html
      : html.querySelector<HTMLElement>(".vileborn-roll-card");
    const attachSupport = (container: HTMLElement): void => {
      if (!isGM() || !message.isContentVisible || !message.uuid || container.querySelector("[data-vileborn-bond]"))
        return;
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.vilebornBond = "true";
      button.textContent = game.i18n.localize("VILEBORN.Social.Support");
      button.addEventListener("click", () => {
        void useBondOnCard(message);
      });
      container.append(button);
      if (data.plan.kind !== "reaction") {
        for (const [key, action] of [
          ["VILEBORN.Challenge.Record", recordChallenge],
          ["VILEBORN.Challenge.Opposition", compareCard],
        ] as const) {
          const control = document.createElement("button");
          control.type = "button";
          control.textContent = game.i18n.localize(key);
          control.addEventListener("click", () => {
            void action(message);
          });
          container.append(control);
        }
      }
    };

    if (existingCard) attachSupport(existingCard);

    if (!target) return;

    void renderCard(data)
      .then((content) => {
        if (!message.isContentVisible) return;
        const current = readRollCard(message);
        if (!current || JSON.stringify(current) !== JSON.stringify(data)) return;
        target.innerHTML = content;
        attachSupport(target);
      })
      .catch((error: unknown) => {
        console.error("vileborn | Roll card rendering failed", error);
      });
  });
};
