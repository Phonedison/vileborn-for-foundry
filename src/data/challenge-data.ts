import type Actor from "@client/documents/actor.mjs";
import { validAdjustment, validGoal, validRound } from "../rules/challenges.ts";

const defineChallengeSchema = () => {
  const fields = foundry.data.fields;

  const number = (initial: number, validate?: (v: unknown) => boolean) =>
    new fields.NumberField<number, number, true, false, true>({ required: true, nullable: false, initial, validate });

  const text = () => new fields.StringField({ initial: "", nullable: false });

  const flag = () => new fields.BooleanField({ required: true, initial: false });

  const bounded =
    (min: number, max: number) =>
    (v: unknown): boolean =>
      typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;

  const effect = (max: number) => ({
    at: number(1, bounded(1, max)),
    text: new fields.StringField({ initial: "", nullable: false }),
  });
  return {
    category: text(),
    description: text(),
    specialRules: text(),
    setbackGuide: text(),
    reference: text(),
    goal: number(6, validGoal),
    manual: number(0, Number.isSafeInteger),
    round: number(1, validRound),
    modifiers: new fields.SchemaField({
      strength: number(0, validAdjustment),
      will: number(0, validAdjustment),
      influence: number(0, validAdjustment),
      reason: number(0, validAdjustment),
      precision: number(0, validAdjustment),
      subterfuge: number(0, validAdjustment),
    }),
    darkness: flag(),
    triggers: new fields.ArrayField(new fields.SchemaField(effect(100)), { initial: [] }),
    effects: new fields.ArrayField(new fields.SchemaField({ ...effect(12), exact: flag() }), { initial: [] }),
    acknowledged: new fields.ArrayField(number(1, bounded(1, 100)), { initial: [] }),
    contributions: new fields.ArrayField(
      new fields.SchemaField({
        messageId: text(),
        successes: number(0, bounded(0, 3)),
        setbacks: number(0, bounded(0, 4)),
        darkness: number(0, bounded(0, 12)),
        table: flag(),
        counts: new fields.BooleanField({ required: true, initial: true }),
      }),
      { initial: [] }
    ),
  };
};

type ChallengeSchema = ReturnType<typeof defineChallengeSchema>;
export class VilebornChallengeData extends foundry.abstract.TypeDataModel<Actor, ChallengeSchema> {
  static override defineSchema() {
    return defineChallengeSchema();
  }
}
