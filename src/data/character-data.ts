import type Actor from "@client/documents/actor.mjs";
import type { ApproachDie } from "../config/approaches.ts";
import { APPROACH_DICE, defaultApproaches } from "../config/approaches.ts";
import { defaultConditions } from "../config/conditions.ts";
import { defaultBackgrounds, emptyBackground } from "../rules/backgrounds.ts";
import { MAX_WOUNDS } from "../rules/character.ts";
import { defaultPowerState, validHeritageMarks, validPowerIds } from "../rules/powers.ts";
import { defaultProgression, GRANT_KINDS, STAGES, validCounter, validSession } from "../rules/progression.ts";
import { defaultSocialState, validBondStrength } from "../rules/social.ts";

const defineCharacterSchema = () => {
  const fields = foundry.data.fields;

  const approach = () =>
    new fields.NumberField<ApproachDie, ApproachDie, true, false, true>({
      required: true,
      nullable: false,
      integer: true,
      initial: 6,
      choices: [...APPROACH_DICE],
    });

  const condition = () => new fields.BooleanField({ required: true, initial: false });

  const traits = () =>
    new fields.ArrayField(new fields.StringField({ required: true, nullable: false, blank: false }), { initial: [] });

  const appliedBackground = () =>
    new fields.SchemaField(
      {
        itemId: new fields.StringField({ initial: "", nullable: false }),
        name: new fields.StringField({ initial: "", nullable: false }),
        powerId: new fields.StringField({ initial: "", nullable: false }),
        powerName: new fields.StringField({ initial: "", nullable: false }),
        impulse: new fields.StringField({ initial: "", nullable: false }),
      },
      { required: true, nullable: false, initial: emptyBackground }
    );

  const powerIds = () =>
    new fields.ArrayField(new fields.StringField({ required: true, nullable: false, blank: false }), {
      initial: [],
      validate: validPowerIds,
    });

  const motivation = () =>
    new fields.SchemaField({
      text: new fields.StringField({ initial: "", nullable: false }),
      marked: condition(),
    });

  const stage = () =>
    new fields.NumberField<number, number, true, false, true>({
      required: true,
      nullable: false,
      initial: 1,
      choices: [...STAGES],
    });

  const counter = () =>
    new fields.NumberField<number, number, true, false, true>({
      required: true,
      nullable: false,
      initial: 0,
      validate: validCounter,
    });

  const session = () =>
    new fields.NumberField<number, number, true, false, true>({
      required: true,
      nullable: false,
      initial: 1,
      validate: validSession,
    });

  return {
    progression: new fields.SchemaField(
      {
        stage: stage(),
        mode: new fields.StringField({ initial: "acts", nullable: false, choices: ["acts", "rapid"] }),
        session: session(),
        grants: new fields.ArrayField(
          new fields.SchemaField({
            stage: stage(),
            session: session(),
            kind: new fields.StringField({ required: true, nullable: false, choices: [...GRANT_KINDS] }),
            value: new fields.StringField({ required: true, nullable: false, blank: false }),
          }),
          { initial: [] }
        ),
        doses: counter(),
        dependency: counter(),
        pendingHealing: counter(),
      },
      { required: true, nullable: false, initial: defaultProgression }
    ),
    social: new fields.SchemaField(
      {
        bonds: new fields.ArrayField(
          new fields.SchemaField({
            targetUuid: new fields.StringField({ required: true, nullable: false, blank: false }),
            name: new fields.StringField({ required: true, nullable: false, blank: false }),
            strength: new fields.NumberField({ initial: 4, nullable: false, validate: validBondStrength }),
            marked: condition(),
          }),
          { initial: [] }
        ),
        aspiration: motivation(),
        duty: motivation(),
        resources: new fields.ArrayField(
          new fields.SchemaField({
            name: new fields.StringField({ required: true, nullable: false, blank: false }),
            details: new fields.StringField({ initial: "", nullable: false }),
            consumable: condition(),
          }),
          { initial: [] }
        ),
      },
      { required: true, nullable: false, initial: defaultSocialState }
    ),
    powers: new fields.SchemaField(
      {
        heritageMarks: new fields.NumberField({
          required: true,
          nullable: false,
          initial: 0,
          validate: validHeritageMarks,
        }),
        markedGifts: powerIds(),
        usedAbilities: powerIds(),
      },
      { required: true, nullable: false, initial: defaultPowerState }
    ),
    backgrounds: new fields.SchemaField(
      {
        origin: appliedBackground(),
        heritage: appliedBackground(),
      },
      { required: true, nullable: false, initial: defaultBackgrounds }
    ),
    biography: new fields.HTMLField({ initial: "" }),
    distinguishingMark: new fields.StringField({ initial: "" }),
    pastEvent: new fields.StringField({ initial: "" }),
    approaches: new fields.SchemaField(
      {
        strength: approach(),
        will: approach(),
        influence: approach(),
        reason: approach(),
        precision: approach(),
        subterfuge: approach(),
      },
      { required: true, nullable: false, initial: defaultApproaches }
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
      { required: true, nullable: false, initial: defaultConditions }
    ),
    wounds: new fields.ArrayField(
      new fields.StringField({
        required: true,
        nullable: false,
        blank: true,
        initial: "",
      }),
      { initial: [], max: MAX_WOUNDS }
    ),
    outOfPlay: new fields.BooleanField({ required: true, initial: false }),
  };
};

type CharacterSchema = ReturnType<typeof defineCharacterSchema>;
export class VilebornCharacterData extends foundry.abstract.TypeDataModel<Actor, CharacterSchema> {
  static override defineSchema() {
    return defineCharacterSchema();
  }
}
