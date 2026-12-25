import { isValidSourcePage } from "../../rules/items/validation.ts";

export const defineSourceField = () => {
  const fields = foundry.data.fields;
  return new fields.SchemaField({
    book: new fields.StringField({ initial: "" }),
    page: new fields.NumberField({ initial: null, nullable: true, validate: isValidSourcePage }),
    version: new fields.StringField({ initial: "" }),
  });
};
