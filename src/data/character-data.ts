import type Actor from "@client/documents/actor.mjs";
import { APPROACH_DICE } from "../config/approaches.ts";
import { MAX_WOUNDS } from "../rules/character.ts";

const defineCharacterSchema = () => {
  const fields = foundry.data.fields;

  const approach = () =>
    new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      //initial: 6,
      choices: [...APPROACH_DICE],
    });

  const condition = () =>
    new fields.BooleanField({ required: true, initial: false });

  const traits = () =>
    new fields.ArrayField(
      new fields.StringField({ required: true, nullable: false, blank: false }),
      { initial: [] },
    );

  return {
    biography: new fields.HTMLField({ initial: "" }),
    distinguishingMark: new fields.StringField({ initial: "" }),
    pastEvent: new fields.StringField({ initial: "" }),
    approaches: new fields.SchemaField({
      strength: approach(),
      will: approach(),
      influence: approach(),
      reason: approach(),
      precision: approach(),
      subterfuge: approach(),
    }),
    personality: traits(),
    training: traits(),
    conditions: new fields.SchemaField({
      anxiety: condition(),
      exhaustion: condition(),
      shame: condition(),
      fear: condition(),
      confusion: condition(),
      anger: condition(),
    }),
    wounds: new fields.ArrayField(
      new fields.StringField({
        required: true,
        nullable: false,
        blank: true,
        initial: "",
      }),
      { initial: [], max: MAX_WOUNDS },
    ),
    outOfPlay: new fields.BooleanField({ required: true, initial: false }),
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
