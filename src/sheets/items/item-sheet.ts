import type { DocumentSheetRenderOptions } from "@client/applications/api/document-sheet.mjs";
import type Item from "@client/documents/item.mjs";
import { SYSTEM_PATH } from "../../config/system.ts";
import { parseSourcePage } from "../../rules/items/sheet-form.ts";
import { notify } from "../../utils/notifications.ts";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ItemSheetV2 } = foundry.applications.sheets;

export class VilebornItemSheet extends HandlebarsApplicationMixin(ItemSheetV2<Item>) {
  static override DEFAULT_OPTIONS = {
    classes: ["vileborn", "sheet", "item"],
    position: { width: 560, height: 620 },
    form: { submitOnChange: false, closeOnSubmit: false },
    actions: {
      toggleItemEdit: VilebornItemSheet.onToggleEdit,
      saveItemDetails: VilebornItemSheet.onSaveDetails,
    },
  };

  static override PARTS = {
    form: { template: `${SYSTEM_PATH}/templates/items/item-sheet.hbs` },
  };

  #editing = false;
  #saving = false;

  protected override async _prepareContext(options: DocumentSheetRenderOptions) {
    const context = await super._prepareContext(options);
    const item = this.item;
    const canEdit = this.isEditable && item.isOwner;

    return {
      ...context,
      item,
      system: item.system,
      canEdit,
      editing: canEdit && this.#editing,
      typeLabel: `TYPES.Item.${item.type}`,
    };
  }

  static async onToggleEdit(this: unknown): Promise<void> {
    if (!(this instanceof VilebornItemSheet) || !this.isEditable || !this.item.isOwner || this.#saving) return;
    this.#editing = !this.#editing;
    await this.render();
  }

  static async onSaveDetails(this: unknown, _event: Event, target: HTMLElement): Promise<void> {
    if (
      !(this instanceof VilebornItemSheet) ||
      !this.isEditable ||
      !this.item.isOwner ||
      !this.#editing ||
      this.#saving
    )
      return;

    const root = target.closest<HTMLElement>("[data-item-details]");
    if (!root) return;

    const read = (field: string) =>
      root.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[data-field="${field}"]`)?.value;

    const name = read("name")?.trim();
    const description = read("description");
    const book = read("book");
    const page = read("page");
    const version = read("version");

    if (!name || description === undefined || book === undefined || page === undefined || version === undefined) {
      notify.warn("VILEBORN.ItemSheet.InvalidFields");
      return;
    }

    let sourcePage: number | null;
    try {
      sourcePage = parseSourcePage(page);
    } catch {
      notify.warn("VILEBORN.ItemSheet.InvalidPage");
      return;
    }

    this.#saving = true;
    if (target instanceof HTMLButtonElement) target.disabled = true;

    try {
      await this.item.update({
        name,
        "system.description": description,
        "system.source.book": book,
        "system.source.page": sourcePage,
        "system.source.version": version,
      });
      this.#editing = false;

      await this.render();
    } catch (error) {
      console.error("vileborn | Item update failed", error);
      notify.error("VILEBORN.Error.Update");
    } finally {
      this.#saving = false;
      if (target instanceof HTMLButtonElement) target.disabled = false;
    }
  }
}
