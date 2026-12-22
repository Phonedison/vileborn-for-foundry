import { localize } from "@/utils/i18n.ts";
import { notify } from "@/utils/notifications.ts";
import type { DocumentSheetRenderOptions } from "@client/applications/api/document-sheet.mjs";
import type Actor from "@client/documents/actor.mjs";
import {
  APPROACHES,
  APPROACH_DICE,
  APPROACH_LABELS,
  isApproach,
  isApproachDie,
} from "../config/approaches.ts";
import {
  CONDITIONS,
  CONDITION_DEFINITIONS,
  isCondition,
  isTraitKind,
} from "../config/conditions.ts";
import { SYSTEM_PATH } from "../config/system.ts";
import { VilebornActor } from "../documents/actor.ts";
import type { CharacterCommand } from "../rules/character.ts";
import { MAX_WOUNDS } from "../rules/character.ts";
import { updateCharacter } from "../services/character-service.ts";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;

export class VilebornCharacterSheet extends HandlebarsApplicationMixin(
  ActorSheetV2<Actor>,
) {
  static override DEFAULT_OPTIONS = {
    classes: ["vileborn", "sheet", "actor", "character"],
    position: { width: 680, height: 720 },
    form: { submitOnChange: false, closeOnSubmit: false },
    actions: { characterCommand: VilebornCharacterSheet.onCommand },
  };

  static override PARTS = {
    form: { template: `${SYSTEM_PATH}/templates/actor/character-sheet.hbs` },
  };

  protected override async _prepareContext(
    options: DocumentSheetRenderOptions,
  ) {
    const context = await super._prepareContext(options);

    const actor = this.actor;

    if (!(actor instanceof VilebornActor))
      throw new Error("Vileborn actor required");
    const state = actor.characterState;

    return {
      ...context,
      actor,
      system: actor.system,
      editable: this.isEditable,
      approaches: APPROACHES.map((id) => ({
        id,
        label: APPROACH_LABELS[id],
        modifier: actor.getConditionModifier(id),
        dice: APPROACH_DICE.map((value) => ({
          value,
          selected: state.approaches[id] === value,
        })),
      })),
      conditions: CONDITIONS.map((id) => ({
        id,
        ...CONDITION_DEFINITIONS[id],
        marked: state.conditions[id],
      })),
      traits: (["personality", "training"] as const).map((kind) => ({
        kind,
        label:
          kind === "personality"
            ? "VILEBORN.Fields.Personality"
            : "VILEBORN.Fields.Training",
        blocked: actor.isFeatureBlocked(kind),
        values: state[kind].map((text, index) => ({ text, index })),
      })),
      wounds: state.wounds.map((description, index) => ({
        description,
        index,
        number: index + 1,
      })),
      woundCount: state.wounds.length,
      maxWounds: MAX_WOUNDS,
      outOfPlay: state.outOfPlay,
    };
  }

  static async onCommand(
    this: unknown,
    _event: Event,
    target: HTMLElement,
  ): Promise<void> {
    if (!(this instanceof VilebornCharacterSheet)) return;

    const actor = this.actor;

    if (!(actor instanceof VilebornActor) || !this.isEditable || !actor.isOwner)
      return;

    const { command, condition, kind, index, approach } = target.dataset;
    const group = target.closest<HTMLElement>("[data-command-group]");
    const input = group?.querySelector<HTMLInputElement>("input[data-draft]");
    let action: CharacterCommand;

    switch (command) {
      case "setApproach": {
        const die = Number(
          group?.querySelector<HTMLSelectElement>("select[data-die]")?.value,
        );
        if (!isApproach(approach) || !isApproachDie(die)) return;
        action = { type: command, approach, die };
        break;
      }

      case "addTrait":
        if (!isTraitKind(kind) || !input?.value.trim()) return;
        action = { type: command, kind, text: input.value };
        break;

      case "removeTrait":
        if (!isTraitKind(kind) || index === undefined) return;
        action = { type: command, kind, index: Number(index) };
        break;

      case "sufferCondition":
      case "removeCondition":
        if (!isCondition(condition)) return;
        action = { type: command, condition };
        break;

      case "sufferWound":
        action = { type: command, description: input?.value ?? "" };
        break;

      case "healWound":
        if (index === undefined) return;
        action = { type: command, index: Number(index) };
        break;

      case "returnToPlay":
        action = { type: command };
        break;

      default:
        return;
    }
    if (target instanceof HTMLButtonElement) target.disabled = true;
    try {
      await updateCharacter(actor, action);
      if (input && (command === "addTrait" || command === "sufferWound"))
        input.value = "";
      await this.render();
    } catch (error) {
      console.error("vileborn | Character command failed", error);
      notify.error(localize("VILEBORN.Error.InvalidCommand"));
    } finally {
      if (target instanceof HTMLButtonElement) target.disabled = false;
    }
  }
}
