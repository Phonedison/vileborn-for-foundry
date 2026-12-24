import { APPROACH_LABELS } from "../config/approaches.ts";
import { SYSTEM_ID, SYSTEM_PATH } from "../config/system.ts";
import type { VilebornActor } from "../documents/actor.ts";
import type { Outcome, RollPlan } from "../rules/dice/engine.ts";
import type { RollExecution } from "../services/roll-service.ts";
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

interface RollCardData {
  version: 1;
  actorUuid: string;
  actorName: string;
  plan: RollPlan;
  outcome: Outcome;
  original: number[];
}
interface SerializedRoll {
  toJSON(): object;
}

const renderCard = (data: RollCardData): Promise<string> => {
  const { actorName, plan, outcome, original } = data;

  return foundry.applications.handlebars.renderTemplate(`${SYSTEM_PATH}/templates/chat/roll.hbs`, {
    actorName,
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
    heritageKept: !!plan.heritage && outcome.kept.index === plan.count,
    dice: outcome.dice.map((d) => ({
      ...d,
      number: d.index + 1,
      original: original[d.index],
      kept: d.index === outcome.kept.index,
      rerolled: outcome.reroll?.index === d.index,
    })),
  });
};

export const publishRoll = async (
  actor: VilebornActor,
  execution: RollExecution<SerializedRoll>,
  mode: MessageMode
): Promise<void> => {
  const messageMode = parseMessageMode(mode);
  const data: RollCardData = {
    version: 1,
    actorUuid: actor.uuid,
    actorName: actor.name ?? "",
    plan: execution.plan,
    outcome: execution.outcome,
    original: execution.original,
  };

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

export const registerRollCardHook = (): void => {
  Hooks.on("renderChatMessageHTML", (message: unknown, html: unknown): void => {
    if (!(message instanceof foundry.documents.ChatMessage) || !(html instanceof HTMLElement)) {
      return;
    }

    if (!message.isContentVisible) return;

    const flag: unknown = message.getFlag(SYSTEM_ID, "roll");

    if (
      !flag ||
      typeof flag !== "object" ||
      !("version" in flag) ||
      flag.version !== 1 ||
      !("plan" in flag) ||
      !("outcome" in flag) ||
      !("original" in flag)
    ) {
      return;
    }

    const target = html.querySelector<HTMLElement>(".message-content");

    if (!target) return;

    void renderCard(flag as RollCardData)
      .then((content) => {
        if (message.isContentVisible) {
          target.innerHTML = content;
        }
      })
      .catch((error: unknown) => {
        console.error("vileborn | Roll card rendering failed", error);
      });
  });
};
