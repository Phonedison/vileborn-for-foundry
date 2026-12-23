import type Item from "@client/documents/item.mjs";
import { APPROACHES } from "../../config/approaches.ts";
import { validAbilityReferences, validContentSlug, validOriginImprovements } from "../../rules/origins/validation.ts";
import { VilebornItemData } from "./item-data.ts";

const defineOriginSchema = () => {
  const fields = foundry.data.fields;
  const options = () =>
    new fields.ArrayField(new fields.StringField({ required: true, nullable: false, blank: false }), { initial: [] });
  return {
    ...VilebornItemData.defineSchema(),
    slug: new fields.StringField({
      initial: "",
      validate: (value: unknown) => value === "" || validContentSlug(value),
    }),
    approachImprovements: new fields.ArrayField(
      new fields.StringField({ required: true, nullable: false, blank: false, choices: [...APPROACHES] }),
      { initial: [], max: 2, validate: validOriginImprovements }
    ),
    personalityOptions: options(),
    trainingOptions: options(),
    abilityReferences: new fields.ArrayField(
      new fields.StringField({ required: true, nullable: false, blank: false, validate: validContentSlug }),
      { initial: [], validate: validAbilityReferences }
    ),
    source: new fields.SchemaField({
      book: new fields.StringField({ initial: "" }),
      page: new fields.NumberField({ initial: null, nullable: true, integer: true, min: 1 }),
      version: new fields.StringField({ initial: "" }),
    }),
  };
};

type OriginSchema = ReturnType<typeof defineOriginSchema>;

export class VilebornOriginData extends foundry.abstract.TypeDataModel<Item, OriginSchema> {
  static override defineSchema() {
    return defineOriginSchema();
  }
}
