import type Item from "@client/documents/item.mjs";
import { APPROACHES } from "../../config/approaches.ts";
import { validContentSlug, validGiftReferences, validHeritageImprovements } from "../../rules/heritage/validation.ts";
import { defineSourceField } from "../fields/source-field.ts";
import { VilebornItemData } from "./item-data.ts";

const defineHeritageSchema = () => {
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
      { initial: [], max: 2, validate: validHeritageImprovements }
    ),
    personalityOptions: options(),
    trainingOptions: options(),
    giftReferences: new fields.ArrayField(
      new fields.StringField({ required: true, nullable: false, blank: false, validate: validContentSlug }),
      { initial: [], validate: validGiftReferences }
    ),
    impulse: new fields.StringField({ initial: "", nullable: false }),
    source: defineSourceField(),
  };
};

type HeritageSchema = ReturnType<typeof defineHeritageSchema>;

export class VilebornHeritageData extends foundry.abstract.TypeDataModel<Item, HeritageSchema> {
  static override defineSchema() {
    return defineHeritageSchema();
  }
}
