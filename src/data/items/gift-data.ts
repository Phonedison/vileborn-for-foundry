import type Item from "@client/documents/item.mjs";
import {
  GIFT_AUTOMATION,
  GIFT_FREQUENCY,
  validGiftAutomation,
  validGiftFrequency,
  validOptionalGiftSlug,
} from "../../rules/gifts/validation.ts";
import { defineSourceField } from "../fields/source-field.ts";
import { VilebornItemData } from "./item-data.ts";

const defineGiftSchema = () => {
  const fields = foundry.data.fields;
  return {
    ...VilebornItemData.defineSchema(),
    slug: new fields.StringField({ initial: "", nullable: false, validate: validOptionalGiftSlug }),
    heritageReference: new fields.StringField({ initial: "", nullable: false, validate: validOptionalGiftSlug }),
    requirements: new fields.StringField({ initial: "", nullable: false }),
    activation: new fields.StringField({ initial: "", nullable: false }),
    sideEffect: new fields.StringField({ initial: "", nullable: false }),
    frequency: new fields.SchemaField({
      mode: new fields.StringField({
        initial: "until-unmarked",
        nullable: false,
        blank: false,
        choices: [...GIFT_FREQUENCY],
        validate: validGiftFrequency,
      }),
      details: new fields.StringField({ initial: "", nullable: false }),
    }),
    automation: new fields.StringField({
      initial: "narrative",
      nullable: false,
      blank: false,
      choices: [...GIFT_AUTOMATION],
      validate: validGiftAutomation,
    }),
    source: defineSourceField(),
  };
};

type GiftSchema = ReturnType<typeof defineGiftSchema>;

export class VilebornGiftData extends foundry.abstract.TypeDataModel<Item, GiftSchema> {
  static override defineSchema() {
    return defineGiftSchema();
  }
}
