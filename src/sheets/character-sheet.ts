import { VilebornItem } from "@/documents/item.ts";
import type { DocumentSheetRenderOptions } from "@client/applications/api/document-sheet.mjs";
import type Actor from "@client/documents/actor.mjs";
import { openCreationDialog } from "../applications/creation-dialog.ts";
import { openPowerDialog } from "../applications/power-dialog.ts";
import { openProgressionGroupDialog } from "../applications/progression-group-dialog.ts";
import { openRollDialog } from "../applications/roll-dialog.ts";
import { APPROACHES, APPROACH_DICE, APPROACH_LABELS, isApproach, isApproachDie } from "../config/approaches.ts";
import { CONDITIONS, CONDITION_DEFINITIONS, isCondition, isTraitKind } from "../config/conditions.ts";
import { ITEM_TYPES, SYSTEM_PATH } from "../config/system.ts";
import { VilebornActor } from "../documents/actor.ts";
import {
  BACKGROUND_TYPES,
  backgroundApproaches,
  duplicateItem,
  isAppliedItem,
  itemSlug,
  matchesPower,
  traitOptions,
} from "../rules/backgrounds.ts";
import type { CharacterCommand } from "../rules/character.ts";
import { MAX_WOUNDS } from "../rules/character.ts";
import { canCreateCharacter } from "../rules/creation.ts";
import { MAX_HERITAGE_MARKS, hasHeritage, impulseDifficulty, learnedPowers } from "../rules/powers.ts";
import {
  DEVANEIO_METHODS,
  GRANT_KINDS,
  canGrant,
  eligibleGifts,
  isDevaneioMethod,
  learnedGiftIds,
  type ProgressionAction,
} from "../rules/progression.ts";
import type { SocialAction } from "../rules/social.ts";
import { applyBackground, copyCharacterItem, removeCharacterItem } from "../services/background-service.ts";
import { updateCharacter } from "../services/character-service.ts";
import { discoverItemDefinitions, itemSourceId } from "../services/item-source.ts";
import type { PowerAction } from "../services/power-service.ts";
import { commitProgression } from "../services/progression-service.ts";
import { commitSocialAction } from "../services/social-service.ts";
import { notify } from "../utils/notifications.ts";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;

export class VilebornCharacterSheet extends HandlebarsApplicationMixin(ActorSheetV2<Actor>) {
  static override DEFAULT_OPTIONS = {
    classes: ["vileborn", "sheet", "actor", "character"],
    position: { width: 680, height: 720 },
    form: { submitOnChange: false, closeOnSubmit: false },
    actions: {
      characterCommand: VilebornCharacterSheet.onCommand,
      rollApproach: VilebornCharacterSheet.onRoll,
      backgroundAction: VilebornCharacterSheet.onBackgroundAction,
      powerAction: VilebornCharacterSheet.onPowerAction,
      socialAction: VilebornCharacterSheet.onSocialAction,
      progressionAction: VilebornCharacterSheet.onProgressionAction,
    },
  };

  static override PARTS = {
    form: { template: `${SYSTEM_PATH}/templates/actor/character-sheet.hbs` },
  };

  #backgroundBusy = false;

  protected override async _prepareContext(options: DocumentSheetRenderOptions) {
    const context = await super._prepareContext(options);

    const actor = this.actor;

    if (!(actor instanceof VilebornActor)) throw new Error("Vileborn actor required");

    const state = actor.characterState;
    const editable = this.isEditable && actor.isOwner;
    const embedded = actor.items.contents;
    const heritageApplied = hasHeritage(state);
    const canRoll = editable && actor.canAct;
    const powerEntries = learnedPowers(state, embedded).map((power) => ({
      id: power.id,
      name: power.name,
      typeLabel: `TYPES.Item.${power.type}`,
      marked: power.marked,
      available: power.available,
      canUse: editable && power.available,
      sideEffect: power.sideEffect,
    }));

    const worldItems = editable
      ? (await discoverItemDefinitions())
          .filter((item) => !duplicateItem(embedded, item))
          .map((item) => ({
            id: itemSourceId(item),
            name: item.name,
            slug: itemSlug(item),
            typeLabel: `TYPES.Item.${item.type}`,
            sourceLabel: item.pack ? game.packs?.get(item.pack)?.title : undefined,
          }))
      : [];

    const characterItemGroups = Object.values(ITEM_TYPES).map((type) => ({
      label: `TYPES.Item.${type}`,
      entries: embedded
        .filter((item) => item.type === type)
        .map((item) => ({
          id: item.id,
          name: item.name,
          img: item.img,
          slug: itemSlug(item),
          locked: !!item.id && (isAppliedItem(state.backgrounds, item.id) || learnedGiftIds(state).includes(item.id)),
        })),
    }));

    const backgroundCards = BACKGROUND_TYPES.map((type) => {
      const applied = state.backgrounds[type];
      return {
        label: `TYPES.Item.${type}`,
        applied: !!applied.itemId,
        ...applied,
        missing: !!applied.itemId && (!actor.items.get(applied.itemId) || !actor.items.get(applied.powerId)),
        candidates:
          editable && !applied.itemId
            ? embedded
                .filter((item) => item.type === type)
                .map((item) => ({
                  id: item.id,
                  name: item.name,
                  slug: itemSlug(item),
                  improvements: backgroundApproaches(item).map((id) => APPROACH_LABELS[id]),
                  personalities: traitOptions(item, "personality").join(", "),
                  trainings: traitOptions(item, "training").join(", "),
                  powers: embedded
                    .filter((power) => matchesPower(item, power))
                    .map((power) => ({ id: power.id, name: power.name, slug: itemSlug(power) })),
                }))
            : [],
      };
    });

    return {
      ...context,
      actor,
      system: actor.system,
      editable,
      socialGM: editable && game.user?.isGM === true,
      progressionData: state.progression,
      progressionGM: editable && game.user?.isGM === true,
      progressionCanAdvance: state.progression.stage < 3,
      progressionCanRapid:
        state.progression.stage === 1 && state.progression.mode === "acts" && !state.progression.grants.length,
      progressionReady: !!state.backgrounds.origin.itemId && !!state.backgrounds.heritage.itemId,
      progressionModeLabel: `VILEBORN.Progression.Mode.${state.progression.mode}`,
      progressionGrants: GRANT_KINDS.map((kind) => ({
        kind,
        label: `VILEBORN.Progression.Kind.${kind}`,
        available: canGrant(state.progression, kind),
        approach: kind === "approach",
        gift: kind === "gift",
        text: kind === "personality" || kind === "training",
      })),
      progressionHistory: state.progression.grants.map((g) => ({
        ...g,
        label: `VILEBORN.Progression.Kind.${g.kind}`,
        valueLabel:
          g.kind === "approach" && isApproach(g.value)
            ? game.i18n.localize(APPROACH_LABELS[g.value])
            : g.kind === "gift"
              ? (embedded.find((i) => i.id === g.value)?.name ?? g.value)
              : g.value,
      })),
      progressionApproaches: APPROACHES.filter((id) => state.approaches[id] < 10).map((id) => ({
        id,
        label: APPROACH_LABELS[id],
      })),
      progressionGifts: eligibleGifts(state, embedded).map((g) => ({ id: g.id, name: g.name })),
      progressionMethods: Object.entries(DEVANEIO_METHODS).map(([method, faces]) => ({
        method,
        faces,
        label: `VILEBORN.Progression.Method.${method}`,
      })),
      socialBonds: state.social.bonds.map((b) => ({ ...b, canStrengthen: b.strength < 10, canWeaken: b.strength > 4 })),
      socialTargets: (game.actors?.contents ?? [])
        .filter(
          (other) =>
            other instanceof VilebornActor &&
            other.type === "character" &&
            other.uuid !== actor.uuid &&
            !!game.user &&
            other.testUserPermission(game.user, "OBSERVER") &&
            !state.social.bonds.some((b) => b.targetUuid === other.uuid)
        )
        .map((other) => ({ uuid: other.uuid, name: other.name })),
      bondsBlocked: actor.isFeatureBlocked("bonds"),
      motivationsBlocked: actor.isFeatureBlocked("motivations"),
      motivations: (["aspiration", "duty"] as const).map((kind) => ({
        kind,
        label: kind === "aspiration" ? "VILEBORN.Social.Aspiration" : "VILEBORN.Social.Duty",
        ...state.social[kind],
        canEdit: editable && (game.user?.isGM === true || (kind === "aspiration" && !state.social[kind].text)),
      })),
      aspirationWounds:
        editable &&
        !state.outOfPlay &&
        !actor.isFeatureBlocked("motivations") &&
        !!state.social.aspiration.text &&
        !state.social.aspiration.marked
          ? state.wounds.map((description, index) => ({ description, index, number: index + 1 }))
          : [],
      dutyConditions:
        editable &&
        !state.outOfPlay &&
        !actor.isFeatureBlocked("motivations") &&
        !!state.social.duty.text &&
        !state.social.duty.marked
          ? CONDITIONS.filter((id) => state.conditions[id]).map((id) => ({
              id,
              label: CONDITION_DEFINITIONS[id].label,
            }))
          : [],
      socialResources: state.social.resources.map((resource, index) => ({ ...resource, index })),
      canCreate: editable && canCreateCharacter(state, embedded.length),
      worldItems,
      characterItemGroups,
      backgroundCards,
      canRoll,
      heritageApplied,
      canExplore: canRoll && heritageApplied && state.powers.heritageMarks < MAX_HERITAGE_MARKS,
      heritageMarks: state.powers.heritageMarks,
      maxHeritageMarks: MAX_HERITAGE_MARKS,
      giftMarks: state.powers.markedGifts.length,
      impulseTarget: impulseDifficulty(state.powers),
      impulseText: state.backgrounds.heritage.impulse,
      powerEntries,
      canResetPowerSession: editable && game.user?.isGM === true && state.powers.usedAbilities.length > 0,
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
        label: kind === "personality" ? "VILEBORN.Fields.Personality" : "VILEBORN.Fields.Training",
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

  static async onBackgroundAction(this: unknown, _event: Event, target: HTMLElement): Promise<void> {
    if (!(this instanceof VilebornCharacterSheet) || !(this.actor instanceof VilebornActor)) return;

    const actor = this.actor;
    const { operation, itemId } = target.dataset;

    if (operation === "open") {
      const item = itemId ? actor.items.get(itemId) : undefined;
      if (item instanceof VilebornItem) await item.sheet?.render(true);
      return;
    }

    if (!this.isEditable || !actor.isOwner || this.#backgroundBusy) return;

    this.#backgroundBusy = true;

    if (target instanceof HTMLButtonElement) target.disabled = true;
    try {
      if (operation === "create") {
        await openCreationDialog(actor);
      } else if (operation === "copy") {
        const id = target.closest("[data-world-items]")?.querySelector<HTMLSelectElement>("select")?.value;
        const source = id ? (await discoverItemDefinitions()).find((item) => itemSourceId(item) === id) : undefined;

        if (!source) throw new Error("VILEBORN.Background.InvalidSelection");
        await copyCharacterItem(actor, source);
      } else if (operation === "remove" && itemId) {
        const confirmed = await foundry.applications.api.DialogV2.confirm({
          window: { title: game.i18n.localize("VILEBORN.Actions.Remove") },
          content: game.i18n.localize("VILEBORN.Background.ConfirmRemove"),
          rejectClose: false,
          modal: true,
        });

        if (confirmed !== true) return;
        await removeCharacterItem(actor, itemId);
      } else if (operation === "apply" && itemId) {
        const group = target.closest<HTMLElement>("[data-background-choice]");

        if (!group) return;

        const choice = {
          itemId,
          powerId: group.querySelector<HTMLSelectElement>("select[data-power]")?.value ?? "",
          personality: group.querySelector<HTMLInputElement>("input[data-personality]")?.value ?? "",
          training: group.querySelector<HTMLInputElement>("input[data-training]")?.value ?? "",
        };

        const confirmed = await foundry.applications.api.DialogV2.confirm({
          window: { title: game.i18n.localize("VILEBORN.Background.Apply") },
          content: game.i18n.localize("VILEBORN.Background.ConfirmApply"),
          rejectClose: false,
          modal: true,
        });

        if (confirmed !== true) return;
        await applyBackground(actor, choice);
      } else return;
      await this.render();
    } catch (error) {
      const key = error instanceof Error ? error.message : "";
      if (key.startsWith("VILEBORN.Background.") || key.startsWith("VILEBORN.Creation.")) notify.warn(key);
      else {
        console.error("vileborn | Character item operation failed", error);
        notify.error("VILEBORN.Error.Update");
      }
    } finally {
      this.#backgroundBusy = false;
      if (target instanceof HTMLButtonElement) target.disabled = false;
    }
  }

  static async onProgressionAction(this: unknown, _event: Event, target: HTMLElement): Promise<void> {
    if (
      !(this instanceof VilebornCharacterSheet) ||
      !this.isEditable ||
      !(this.actor instanceof VilebornActor) ||
      !this.actor.isOwner ||
      game.user?.isGM !== true ||
      this.#backgroundBusy
    )
      return;

    const actor = this.actor;
    const operation = target.dataset.operation;
    const group = target.closest<HTMLElement>("[data-progression-group]");
    const kind = GRANT_KINDS.find((k) => k === target.dataset.kind);
    const value = group?.querySelector<HTMLInputElement | HTMLSelectElement>("[data-progression-value]")?.value ?? "";
    const method = group?.querySelector<HTMLSelectElement>("[data-progression-method]")?.value;
    const expected = JSON.stringify(actor.characterState);
    let action: ProgressionAction;
    if (operation === "syncGroup") {
      this.#backgroundBusy = true;
      try {
        await openProgressionGroupDialog(actor);
      } catch (error) {
        const key = error instanceof Error ? error.message : "";
        if (key.startsWith("VILEBORN.Progression.") || key === "VILEBORN.Error.Permission") notify.warn(key);
        else {
          console.error("vileborn | Group progression failed", error);
          notify.error("VILEBORN.Error.Update");
        }
      } finally {
        this.#backgroundBusy = false;
      }
      return;
    }
    if (operation === "grant" && kind) action = { type: "grant", kind, value };
    else if (
      operation === "advance" ||
      operation === "rapid" ||
      operation === "session" ||
      operation === "dose" ||
      operation === "heal" ||
      operation === "withdrawal"
    )
      action = { type: operation };
    else if (operation === "consume" && isDevaneioMethod(method)) action = { type: "consume", method, result: 0 };
    else return;

    this.#backgroundBusy = true;

    if (target instanceof HTMLButtonElement) target.disabled = true;
    try {
      const confirmed = await foundry.applications.api.DialogV2.confirm({
        window: { title: game.i18n.localize("VILEBORN.Progression.Title") },
        content: game.i18n.localize("VILEBORN.Progression.Confirm"),
        rejectClose: false,
        modal: true,
      });

      if (confirmed !== true) return;

      let dependencyRoll: { toJSON(): object } | undefined;

      if (action.type === "consume") {
        if (
          JSON.stringify(actor.characterState) !== expected ||
          !actor.characterState.progression.doses ||
          game.user?.isGM !== true
        )
          throw new Error("VILEBORN.Progression.Changed");
        const roll = await new foundry.dice.Roll(`1d${DEVANEIO_METHODS[action.method]}`).evaluate();
        dependencyRoll = roll;
        action = { ...action, result: roll.dice[0]?.results[0]?.result ?? 0 };
      }
      await commitProgression(actor, action, () => game.user?.isGM === true, expected);
      if (dependencyRoll) {
        try {
          const message = await foundry.documents.ChatMessage.create(
            {
              speaker: foundry.documents.ChatMessage.getSpeaker({ actor }),
              content: game.i18n.localize("VILEBORN.Progression.Devaneio"),
              rolls: [JSON.stringify(dependencyRoll.toJSON())],
            },
            { messageMode: "gm" }
          );

          if (!message) throw new Error("Chat message not created");
        } catch (error) {
          console.error("vileborn | Devaneio committed but chat failed", error);
          notify.warn("VILEBORN.Progression.ChatFailed");
        }
      }
      await this.render();
    } catch (error) {
      const key = error instanceof Error ? error.message : "";
      if (key.startsWith("VILEBORN.Progression.") || key === "VILEBORN.Error.Permission") notify.warn(key);
      else {
        console.error("vileborn | Progression failed", error);
        notify.error("VILEBORN.Error.Update");
      }
    } finally {
      this.#backgroundBusy = false;
      if (target instanceof HTMLButtonElement) target.disabled = false;
    }
  }

  static async onSocialAction(this: unknown, _event: Event, target: HTMLElement): Promise<void> {
    if (
      !(this instanceof VilebornCharacterSheet) ||
      !this.isEditable ||
      !(this.actor instanceof VilebornActor) ||
      !this.actor.isOwner ||
      this.#backgroundBusy
    )
      return;

    const actor = this.actor;
    const { operation, targetUuid, kind, index, condition } = target.dataset;
    const group = target.closest<HTMLElement>("[data-social-group]");
    const text = group?.querySelector<HTMLInputElement>("[data-social-text]")?.value ?? "";

    const isGM = () => game.user?.isGM === true;

    const state = actor.characterState;

    let action: SocialAction;
    if (operation === "addBond") {
      const uuid = group?.querySelector<HTMLSelectElement>("[data-social-target]")?.value;
      const other = game.actors?.contents.find((a) => a.uuid === uuid);

      if (
        !(other instanceof VilebornActor) ||
        other.type !== "character" ||
        !game.user ||
        !other.testUserPermission(game.user, "OBSERVER")
      )
        return;
      action = { type: "addBond", targetUuid: other.uuid, name: other.name ?? "" };
    } else if ((operation === "strengthen" || operation === "weaken") && targetUuid) {
      action = { type: "changeBond", targetUuid, delta: operation === "strengthen" ? 1 : -1 };
    } else if (operation === "removeBond" && targetUuid) action = { type: "removeBond", targetUuid };
    else if (operation === "resetBonds") action = { type: "resetBonds" };
    else if (operation === "setMotivation" && (kind === "aspiration" || kind === "duty"))
      action = { type: "setMotivation", kind, text };
    else if (operation === "restoreMotivation" && (kind === "aspiration" || kind === "duty"))
      action = { type: "restoreMotivation", kind };
    else if (operation === "useAspiration" && index !== undefined)
      action = { type: "useAspiration", index: Number(index) };
    else if (operation === "useDuty" && isCondition(condition)) action = { type: "useDuty", condition };
    else if (operation === "addResource")
      action = {
        type: "addResource",
        name: text,
        details: group?.querySelector<HTMLTextAreaElement>("[data-social-details]")?.value ?? "",
        consumable: group?.querySelector<HTMLInputElement>("[data-social-consumable]")?.checked === true,
      };
    else if ((operation === "useResource" || operation === "removeResource") && index !== undefined) {
      const expected = state.social.resources[Number(index)];
      if (!expected) return;
      action = { type: operation, index: Number(index), expected };
    } else return;
    this.#backgroundBusy = true;
    if (target instanceof HTMLButtonElement) target.disabled = true;
    try {
      const expected = JSON.stringify({
        social: state.social,
        wounds: state.wounds,
        conditions: state.conditions,
        outOfPlay: state.outOfPlay,
      });

      const confirmed = await foundry.applications.api.DialogV2.confirm({
        window: { title: game.i18n.localize("VILEBORN.Social.Title") },
        content: game.i18n.localize("VILEBORN.Social.Confirm"),
        rejectClose: false,
        modal: true,
      });

      if (confirmed !== true) return;

      const current = actor.characterState;

      if (
        expected !==
        JSON.stringify({
          social: current.social,
          wounds: current.wounds,
          conditions: current.conditions,
          outOfPlay: current.outOfPlay,
        })
      )
        throw new Error("VILEBORN.Social.Changed");
      await commitSocialAction(actor, action, isGM, expected);
      await this.render();
    } catch (error) {
      const key = error instanceof Error ? error.message : "";
      if (key.startsWith("VILEBORN.Social.") || key === "VILEBORN.Error.Permission") notify.warn(key);
      else {
        console.error("vileborn | Social action failed", error);
        notify.error("VILEBORN.Error.Update");
      }
    } finally {
      this.#backgroundBusy = false;
      if (target instanceof HTMLButtonElement) target.disabled = false;
    }
  }

  static async onPowerAction(this: unknown, _event: Event, target: HTMLElement): Promise<void> {
    if (
      !(this instanceof VilebornCharacterSheet) ||
      !this.isEditable ||
      !(this.actor instanceof VilebornActor) ||
      !this.actor.isOwner
    )
      return;
    if (this.#backgroundBusy) return;
    const { operation, itemId } = target.dataset;
    let action: PowerAction;
    if (operation === "use" && itemId) action = { type: "use", itemId };
    else if (operation === "yield") action = { type: "yield" };
    else if (operation === "sessionReset" && game.user?.isGM === true) action = { type: "sessionReset" };
    else return;

    this.#backgroundBusy = true;

    if (target instanceof HTMLButtonElement) target.disabled = true;
    try {
      await openPowerDialog(this.actor, action);
      await this.render();
    } catch (error) {
      const key = error instanceof Error ? error.message : "";

      if (
        key.startsWith("VILEBORN.Power.") ||
        key === "VILEBORN.Error.Permission" ||
        key === "VILEBORN.State.OutOfPlay"
      )
        notify.warn(key);
      else {
        console.error("vileborn | Power action failed", error);
        notify.error("VILEBORN.Error.Update");
      }
    } finally {
      this.#backgroundBusy = false;
      if (target instanceof HTMLButtonElement) target.disabled = false;
    }
  }

  static async onRoll(this: unknown, _event: Event, target: HTMLElement): Promise<void> {
    if (!(this instanceof VilebornCharacterSheet) || !this.isEditable || !(this.actor instanceof VilebornActor)) return;

    const { approach, kind } = target.dataset;

    if (!isApproach(approach)) return;
    if (kind === "heritage") await openRollDialog(this.actor, approach, "dark", "heritage");
    else if (kind === "impulse" && approach === "will")
      await openRollDialog(this.actor, approach, "reaction", "impulse");
    else if (kind === "test" || kind === "reaction" || kind === "dark")
      await openRollDialog(this.actor, approach, kind);
    else return;
  }
  static async onCommand(this: unknown, _event: Event, target: HTMLElement): Promise<void> {
    if (!(this instanceof VilebornCharacterSheet)) return;

    const actor = this.actor;

    if (!(actor instanceof VilebornActor) || !this.isEditable || !actor.isOwner) return;

    const { command, condition, kind, index, approach } = target.dataset;
    const group = target.closest<HTMLElement>("[data-command-group]");
    const input = group?.querySelector<HTMLInputElement>("input[data-draft]");

    let action: CharacterCommand;

    switch (command) {
      case "setApproach": {
        const die = Number(group?.querySelector<HTMLSelectElement>("select[data-die]")?.value);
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
      if (input && (command === "addTrait" || command === "sufferWound")) input.value = "";
      await this.render();
    } catch (error) {
      console.error("vileborn | Character command failed", error);
      notify.error("VILEBORN.Error.Update");
    } finally {
      if (target instanceof HTMLButtonElement) target.disabled = false;
    }
  }
}
