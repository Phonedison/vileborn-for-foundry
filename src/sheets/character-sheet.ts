import { SYSTEM_PATH } from "@/config/system";
import type { DocumentSheetRenderOptions } from "@client/applications/api/document-sheet.mjs";
import type Actor from "@client/documents/actor.mjs";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;

export class VilebornCharacterSheet extends HandlebarsApplicationMixin(
  ActorSheetV2<Actor>,
) {
  static override DEFAULT_OPTIONS = {
    classes: ["vileborn", "sheet", "actor", "character"],
    position: { width: 640, height: 520 },
    form: { submitOnChange: true, closeOnSubmit: false },
  };

  static override PARTS = {
    form: {
      template: `${SYSTEM_PATH}/templates/actor/character-sheet.hbs`,
    },
  };

  protected override async _prepareContext(
    options: DocumentSheetRenderOptions,
  ) {
    const context = await super._prepareContext(options);
    return {
      ...context,
      actor: this.actor,
      system: this.actor.system,
    };
  }
}
