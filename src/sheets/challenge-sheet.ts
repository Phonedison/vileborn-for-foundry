import type Actor from "@client/documents/actor.mjs";
import type { DocumentSheetRenderOptions } from "@client/applications/api/document-sheet.mjs";
import { APPROACHES, APPROACH_LABELS, isApproach } from "../config/approaches.ts";
import { SYSTEM_PATH } from "../config/system.ts";
import { VilebornActor } from "../documents/actor.ts";
import { challengeProgress, darknessEffects, parseChallengeDefinition, pendingTriggers, type ChallengeAction } from "../rules/challenges.ts";
import { commitChallenge, commitChallengeAction } from "../services/challenge-service.ts";
import { openRollDialog } from "../applications/roll-dialog.ts";
import { notify } from "../utils/notifications.ts";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;
const isGM = () => game.user?.isGM === true;
export class VilebornChallengeSheet extends HandlebarsApplicationMixin(ActorSheetV2<Actor>) {
  static override DEFAULT_OPTIONS = {
    classes: ["vileborn", "sheet", "actor", "challenge"],
    position: { width: 680, height: 740 },
    form: { submitOnChange: false, closeOnSubmit: false, handler: () => {} },
    actions: { challengeAction: VilebornChallengeSheet.onAction },
  };
  static override PARTS = { form: { template: `${SYSTEM_PATH}/templates/actor/challenge-sheet.hbs` } };
  #busy = false;
  #editing = false;
  #expected = "";
  protected override async _prepareContext(options: DocumentSheetRenderOptions) {
    const context = await super._prepareContext(options);
    const actor = this.actor;
    if (!(actor instanceof VilebornActor) || actor.type !== "challenge" || !isGM() || !actor.isOwner)
      return { ...context, challengeGM: false };
    const state = actor.challengeState;
    const progress = challengeProgress(state);
    const pending = pendingTriggers(state);
    return {
      ...context, actor, challengeGM: true, challengeEditable: this.isEditable, challengeEditing: this.isEditable && this.#editing,
      challengeState: state, progress, complete: progress >= state.goal,
      track: Array.from({ length: Math.min(100, state.goal) }, (_, i) => ({
        number: i + 1, filled: progress > i, trigger: state.triggers.some((t) => t.at === i + 1),
      })),
      challengeModifiers: APPROACHES.map((id) => ({ id, label: APPROACH_LABELS[id], value: state.modifiers[id] })),
      triggerText: state.triggers.map((t) => `${t.at}: ${t.text}`).join("\n"),
      effectText: state.effects.map((e) => `${e.at}${e.exact ? "" : "+"}: ${e.text}`).join("\n"),
      pending, triggerRows: state.triggers.map((t) => ({ ...t, acknowledged: state.acknowledged.includes(t.at) })),
      contributionRows: state.contributions.map((c) => ({ ...c, effects: c.table && c.darkness ? darknessEffects(state, c.darkness) : [] })),
      challengeCharacters: (game.actors?.contents ?? []).filter((a) => a instanceof VilebornActor && a.type === "character" && a.isOwner && a.canAct).map((a) => ({ id: a.id, name: a.name })),
    };
  }
  static async onAction(this: unknown, _event: Event, target: HTMLElement): Promise<void> {
    if (!(this instanceof VilebornChallengeSheet) || !(this.actor instanceof VilebornActor) || !this.isEditable || !isGM() || !this.actor.isOwner || this.#busy) return;
    const actor = this.actor;
    if (actor.type !== "challenge") return;
    const root = target.closest<HTMLElement>("[data-challenge]");
    if (!root) return;
    const read = (key: string) => root.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`[data-field="${key}"]`)?.value;
    const op = target.dataset.operation;
    this.#busy = true;
    if (target instanceof HTMLButtonElement) target.disabled = true;
    try {
      if (op === "edit") {
        this.#expected = JSON.stringify(actor.challengeState);
        this.#editing = true;
      } else if (op === "cancel") this.#editing = false;
      else if (op === "save" && this.#editing) {
        const name = read("name")?.trim();
        if (!name) throw new Error("VILEBORN.Challenge.Invalid");
        await commitChallenge(actor, (s) => parseChallengeDefinition(s, (key) => key === "darkness" ? (root.querySelector<HTMLInputElement>(`[data-field="darkness"]`)?.checked ? "on" : "") : read(key)), isGM, this.#expected, name);
        this.#editing = false;
      } else if (!this.#editing && op === "roll") {
        const id = read("character");
        const approach = read("approach");
        const character = id ? game.actors?.get(id) : undefined;
        if (!(character instanceof VilebornActor) || character.type !== "character" || !isApproach(approach)) throw new Error("VILEBORN.Challenge.Invalid");
        const state = actor.challengeState;
        const uuid = actor.uuid;
        if (!uuid) throw new Error("VILEBORN.Challenge.Invalid");
        const definition = (s: typeof state) => JSON.stringify([s.darkness, s.modifiers, s.effects]);
        const expected = definition(state);
        await openRollDialog(character, approach, state.darkness ? "dark" : "test", undefined, {
          uuid, modifier: state.modifiers[approach], tableDarkness: state.darkness,
          isCurrent: () => actor.isOwner && actor.type === "challenge" && definition(actor.challengeState) === expected,
        });
      } else if (!this.#editing) {
        let action: ChallengeAction;
        if (op === "plus" || op === "minus") action = { type: "adjust", delta: op === "plus" ? 1 : -1 };
        else if (op === "round") action = { type: "round" };
        else if (op === "ack") action = { type: "acknowledge", at: Number(target.dataset.at) };
        else if (op === "remove" && target.dataset.messageId) action = { type: "remove", messageId: target.dataset.messageId };
        else return;
        await commitChallengeAction(actor, action, isGM);
      } else return;
      await this.render();
    } catch (error) {
      const key = error instanceof Error ? error.message : "";
      if (key.startsWith("VILEBORN.Challenge.") || key === "VILEBORN.Error.Permission") notify.warn(key);
      else { console.error("vileborn | Challenge action failed", error); notify.error("VILEBORN.Error.Update"); }
    } finally {
      this.#busy = false;
      if (target instanceof HTMLButtonElement) target.disabled = false;
    }
  }
}
