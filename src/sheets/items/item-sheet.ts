import { getItemSheetFields, parseItemFields } from "@/rules/items/sheet-fields.ts";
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
    form: { submitOnChange: false, closeOnSubmit: false, handler: () => {} },
    actions: {
      toggleItemEdit: VilebornItemSheet.onToggleEdit,
      saveItemDetails: VilebornItemSheet.onSaveDetails,
      addItemRow: VilebornItemSheet.onAddRow,
      removeItemRow: VilebornItemSheet.onRemoveRow,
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
    const system = item.system;
    const canEdit = this.isEditable && item.isOwner;

    const itemFields = getItemSheetFields(item.type).map((field) => {
      const value: unknown = foundry.utils.getProperty(system, field.key);
      const values = Array.isArray(value) ? value.map(String) : [];
      const choices = [...(field.choices ?? [])];

      if (field.kind === "approaches") {
        choices.sort((a, b) => {
          const order = (id: string) => (values.includes(id) ? values.indexOf(id) : values.length);
          return order(a.value) - order(b.value);
        });
      }

      return {
        ...field,
        value,
        values,
        list: field.kind === "list",
        approaches: field.kind === "approaches",
        select: field.kind === "select",
        textarea: field.kind === "textarea",
        choices: choices.map((choice) => ({
          ...choice,
          selected: value === choice.value || values.includes(choice.value),
        })),
        displayChoices: choices.filter((choice) => value === choice.value || values.includes(choice.value)),
      };
    });

    const description = String(foundry.utils.getProperty(system, "description") ?? "");

    const enrichedDescription = await foundry.applications.ux.TextEditor.enrichHTML(description, {
      secrets: item.isOwner,
      relativeTo: item,
    });

    return {
      ...context,
      itemFields,
      enrichedDescription,
      item,
      system,
      canEdit,
      editing: canEdit && this.#editing,
      typeLabel: `TYPES.Item.${item.type}`,
    };
  }

  static onAddRow(this: unknown, _event: Event, target: HTMLElement): void {
    if (
      !(this instanceof VilebornItemSheet) ||
      !this.isEditable ||
      !this.item.isOwner ||
      !this.#editing ||
      this.#saving
    )
      return;

    const list = target.closest<HTMLElement>("[data-list]");
    const template = list?.querySelector<HTMLTemplateElement>("template");

    if (!list || !template) return;

    const row = template.content.cloneNode(true) as DocumentFragment;
    const input = row.querySelector<HTMLInputElement>("input");

    list.querySelector("[data-rows]")?.append(row);
    input?.focus();
  }

  static onRemoveRow(this: unknown, _event: Event, target: HTMLElement): void {
    if (
      !(this instanceof VilebornItemSheet) ||
      !this.isEditable ||
      !this.item.isOwner ||
      !this.#editing ||
      this.#saving
    )
      return;
    target.closest("[data-row]")?.remove();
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
      root.querySelector<HTMLElement & { value: string }>(`[data-field="${field}"]`)?.value;

    const name = read("name")?.trim();
    const img = read("img")?.trim();
    const description = read("description");
    const book = read("book");
    const page = read("page");
    const version = read("version");

    if (
      !name ||
      !img ||
      description === undefined ||
      book === undefined ||
      page === undefined ||
      version === undefined
    ) {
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

    let specific: Record<string, string | string[]>;
    try {
      specific = parseItemFields(this.item.type, (key) => {
        const list = root.querySelector<HTMLElement>(`[data-list="${key}"]`);

        if (list)
          return Array.from(list.querySelectorAll<HTMLInputElement>("[data-rows] input"), (input) => input.value);

        const group = root.querySelector<HTMLElement>(`[data-approaches="${key}"]`);
        if (group) return Array.from(group.querySelectorAll<HTMLInputElement>("input:checked"), (input) => input.value);

        return read(key);
      });
    } catch (error) {
      const key = error instanceof Error ? error.message : "";
      const field = getItemSheetFields(this.item.type).find((f) => f.key === key);

      if (field)
        ui.notifications?.warn(
          `${game.i18n.localize("VILEBORN.ItemSheet.InvalidSpecific")} ${game.i18n.localize(field.label)}`
        );
      else notify.warn("VILEBORN.ItemSheet.InvalidFields");
      return;
    }

    this.#saving = true;
    if (target instanceof HTMLButtonElement) target.disabled = true;

    try {
      await this.item.update({
        ...specific,
        name,
        img: img as Item["img"],
        "system.description": description,
        "system.source.book": book,
        "system.source.page": sourcePage,
        "system.source.version": version,
      });
      this.#editing = false;

      await this.render();
    } catch (error) {
      console.error("vileborn | Item update failed", error);
      notify.error("VILEBORN.ItemSheet.UpdateFailed");
    } finally {
      this.#saving = false;
      if (target instanceof HTMLButtonElement) target.disabled = false;
    }
  }
}
