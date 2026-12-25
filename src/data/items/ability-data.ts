import type Item from "@client/documents/item.mjs";
import {
  ABILITY_AUTOMATION,
  ABILITY_FREQUENCY,
  validAbilityAutomation,
  validAbilityFrequency,
  validOptionalAbilitySlug,
} from "../../rules/abilities/validation.ts";
import { defineSourceField } from "../fields/source-field.ts";
import { VilebornItemData } from "./item-data.ts";

const defineAbilitySchema = () => {
  const fields = foundry.data.fields;
  return {
    ...VilebornItemData.defineSchema(),
    slug: new fields.StringField({ initial: "", nullable: false, validate: validOptionalAbilitySlug }),
    originReference: new fields.StringField({ initial: "", nullable: false, validate: validOptionalAbilitySlug }),
    requirements: new fields.StringField({ initial: "", nullable: false }),
    activation: new fields.StringField({ initial: "", nullable: false }),
    frequency: new fields.SchemaField({
      mode: new fields.StringField({
        initial: "unspecified",
        nullable: false,
        blank: false,
        choices: [...ABILITY_FREQUENCY],
        validate: validAbilityFrequency,
      }),
      details: new fields.StringField({ initial: "", nullable: false }),
    }),
    automation: new fields.StringField({
      initial: "narrative",
      nullable: false,
      blank: false,
      choices: [...ABILITY_AUTOMATION],
      validate: validAbilityAutomation,
    }),
    source: defineSourceField(),
  };
};

type AbilitySchema = ReturnType<typeof defineAbilitySchema>;

export class VilebornAbilityData extends foundry.abstract.TypeDataModel<Item, AbilitySchema> {
  static override defineSchema() {
    return defineAbilitySchema();
  }
}
