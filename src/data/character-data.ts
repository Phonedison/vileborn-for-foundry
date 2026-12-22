import type Actor from "@client/documents/actor.mjs";
import type { ApproachDie } from "../config/approaches.ts";
import { APPROACH_DICE, defaultApproaches } from "../config/approaches.ts";
import { defaultConditions } from "../config/conditions.ts";
import { MAX_WOUNDS } from "../rules/character.ts";

function defineCharacterSchema() {
  const fields = foundry.data.fields;

  const approach = () =>
    new fields.NumberField<ApproachDie, ApproachDie, true, false, true>({
      required: true,
      nullable: false,
      integer: true,
      initial: 6,
      choices: [...APPROACH_DICE],
    });

  const condition = () =>
    new fields.BooleanField({
      required: true,
      nullable: false,
      initial: false,
    });

  const traits = () =>
    new fields.ArrayField(
      new fields.StringField({
        required: true,
        nullable: false,
        blank: false,
      }),
      {
        required: true,
        nullable: false,
        initial: [],
      },
    );

  return {
    biography: new fields.HTMLField({
      required: true,
      nullable: false,
      initial: "",
    }),

    distinguishingMark: new fields.StringField({
      required: true,
      nullable: false,
      initial: "",
    }),

    pastEvent: new fields.StringField({
      required: true,
      nullable: false,
      initial: "",
    }),

    approaches: new fields.SchemaField(
      {
        strength: approach(),
        will: approach(),
        influence: approach(),
        reason: approach(),
        precision: approach(),
        subterfuge: approach(),
      },
      {
        required: true,
        nullable: false,
        initial: defaultApproaches,
      },
    ),

    personality: traits(),

    training: traits(),

    conditions: new fields.SchemaField(
      {
        anxiety: condition(),
        exhaustion: condition(),
        shame: condition(),
        fear: condition(),
        confusion: condition(),
        anger: condition(),
      },
      {
        required: true,
        nullable: false,
        initial: defaultConditions,
      },
    ),

    wounds: new fields.ArrayField(
      new fields.StringField({
        required: true,
        nullable: false,
        blank: true,
        initial: "",
      }),
      {
        required: true,
        nullable: false,
        initial: [],
        max: MAX_WOUNDS,
      },
    ),

    outOfPlay: new fields.BooleanField({
      required: true,
      nullable: false,
      initial: false,
    }),
  };
}

type CharacterSchema = ReturnType<typeof defineCharacterSchema>;

export class VilebornCharacterData extends foundry.abstract.TypeDataModel<
  Actor,
  CharacterSchema
> {
  static override defineSchema() {
    return defineCharacterSchema();
  }
}
