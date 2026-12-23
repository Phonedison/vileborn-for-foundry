import type Item from "@client/documents/item.mjs";

const defineItemSchema = () => {
  const fields = foundry.data.fields;
  return {
    description: new fields.HTMLField({ initial: "" }),
  };
};

type ItemSchema = ReturnType<typeof defineItemSchema>;

export class VilebornItemData extends foundry.abstract.TypeDataModel<Item, ItemSchema> {
  static override defineSchema() {
    return defineItemSchema();
  }
}
