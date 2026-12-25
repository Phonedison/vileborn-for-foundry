import { APPROACHES, APPROACH_LABELS } from "../../config/approaches.ts";
import type { VilebornItemType } from "../../config/system.ts";
import { ABILITY_AUTOMATION, ABILITY_FREQUENCY, validOptionalAbilitySlug } from "../abilities/validation.ts";
import { GIFT_FREQUENCY } from "../gifts/validation.ts";
import { validAbilityReferences, validOriginImprovements } from "../origins/validation.ts";

type Choice = { value: string; label: string };
type Field = {
  key: string;
  label: string;
  kind: "text" | "textarea" | "list" | "select" | "approaches";
  choices?: readonly Choice[];
  validate?: (value: unknown) => boolean;
};

const labels = "VILEBORN.ItemSheet.";

const field = (key: string, label: string, kind: Field["kind"] = "text", validate?: Field["validate"]): Field => ({
  key,
  label: labels + label,
  kind,
  validate,
});

const choices = (values: readonly string[], prefix: string): Choice[] =>
  values.map((value) => ({ value, label: labels + prefix + value }));

const slug = field("slug", "Slug", "text", validOptionalAbilitySlug);

const background = [
  slug,
  {
    ...field("approachImprovements", "Improvements", "approaches", validOriginImprovements),
    choices: APPROACHES.map((value) => ({
      value,
      label: APPROACH_LABELS[value],
    })),
  },
  field("personalityOptions", "Personalities", "list"),
  field("trainingOptions", "Trainings", "list"),
];

const power = (gift: boolean): Field[] => [
  slug,
  field(
    gift ? "heritageReference" : "originReference",
    gift ? "HeritageReference" : "OriginReference",
    "text",
    validOptionalAbilitySlug
  ),
  field("requirements", "Requirements", "textarea"),
  field("activation", "Activation", "textarea"),
  ...(gift ? [field("sideEffect", "SideEffect", "textarea")] : []),
  {
    ...field("frequency.mode", "Frequency", "select"),
    choices: choices(gift ? GIFT_FREQUENCY : ABILITY_FREQUENCY, "FrequencyModes."),
  },
  field("frequency.details", "FrequencyDetails", "textarea"),
  {
    ...field("automation", "Automation", "select"),
    choices: choices(ABILITY_AUTOMATION, "AutomationModes."),
  },
];

export const ITEM_SHEET_FIELDS: Record<VilebornItemType, readonly Field[]> = {
  origin: [...background, field("abilityReferences", "AbilityReferences", "list", validAbilityReferences)],
  heritage: [
    ...background,
    field("impulse", "Impulse", "textarea"),
    field("giftReferences", "GiftReferences", "list", validAbilityReferences),
  ],
  ability: power(false),
  gift: power(true),
};

export const getItemSheetFields = (type: unknown): readonly Field[] => {
  if (typeof type !== "string" || !Object.hasOwn(ITEM_SHEET_FIELDS, type)) throw new Error("Unknown item type");
  return ITEM_SHEET_FIELDS[type as VilebornItemType];
};
export const parseItemFields = (type: unknown, read: (key: string) => unknown): Record<string, string | string[]> => {
  const patch: Record<string, string | string[]> = {};

  for (const f of getItemSheetFields(type)) {
    const raw = read(f.key);
    let value: string | string[];

    if (f.kind === "list" || f.kind === "approaches") {
      if (!Array.isArray(raw) || !raw.every((v) => typeof v === "string")) throw new Error(f.key);
      value = raw.map((v) => v.trim()).filter((v) => v !== "");
    } else {
      if (typeof raw !== "string") throw new Error(f.key);
      value = f.kind === "text" ? raw.trim() : raw;
    }
    if (f.validate && !f.validate(value)) throw new Error(f.key);
    if (f.kind === "select" && !f.choices?.some((c) => c.value === value)) throw new Error(f.key);
    patch[`system.${f.key}`] = value;
  }

  return patch;
};
