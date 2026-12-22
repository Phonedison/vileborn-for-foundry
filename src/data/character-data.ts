import type Actor from "@client/documents/actor.mjs";

const defineCharacterSchema = () => {
  const fields = foundry.data.fields;
  return {
    hp: new fields.SchemaField({
      value: new fields.NumberField({
        required: true,
        integer: true,
        initial: 10,
        min: 0,
      }),
      max: new fields.NumberField({
        required: true,
        integer: true,
        initial: 10,
        min: 1,
      }),
    }),
    resolve: new fields.SchemaField({
      value: new fields.NumberField({
        required: true,
        integer: true,
        initial: 5,
        min: 0,
      }),
      max: new fields.NumberField({
        required: true,
        integer: true,
        initial: 5,
        min: 1,
      }),
    }),
    biography: new fields.HTMLField({ initial: "" }),
  };
};

type CharacterSchema = ReturnType<typeof defineCharacterSchema>;

export class VilebornCharacterData extends foundry.abstract.TypeDataModel<
  Actor,
  CharacterSchema
> {
  static override defineSchema() {
    return defineCharacterSchema();
  }
}
