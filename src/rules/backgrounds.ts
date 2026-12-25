import { isApproach, isApproachDie, stepDie } from "../config/approaches.ts";
import type { CharacterState } from "./character.ts";
import { validContentSlug } from "./origins/validation.ts";

export const BACKGROUND_TYPES = ["origin", "heritage"] as const;
export type BackgroundType = (typeof BACKGROUND_TYPES)[number];
export interface AppliedBackground {
  itemId: string;
  name: string;
  powerId: string;
  powerName: string;
  impulse: string;
}
export type Backgrounds = Record<BackgroundType, AppliedBackground>;
export const emptyBackground = (): AppliedBackground => ({
  itemId: "",
  name: "",
  powerId: "",
  powerName: "",
  impulse: "",
});
export const defaultBackgrounds = (): Backgrounds => ({
  origin: emptyBackground(),
  heritage: emptyBackground(),
});
export interface BackgroundItem {
  id: string | null | undefined;
  type: string;
  name: string;
  system: object;
}
export interface BackgroundChoice {
  itemId: string;
  powerId: string;
  personality: string;
  training: string;
}

export const isBackgroundType = (value: unknown): value is BackgroundType =>
  BACKGROUND_TYPES.some((type) => type === value);

const property = (item: BackgroundItem, key: string): unknown => (item.system as Record<string, unknown>)[key];

export const itemSlug = (item: BackgroundItem): string => {
  const slug = property(item, "slug");
  return typeof slug === "string" ? slug : "";
};

export const traitOptions = (item: BackgroundItem, kind: "personality" | "training"): string[] => {
  const values = property(item, `${kind}Options`);
  return Array.isArray(values) ? values.filter((v): v is string => typeof v === "string" && !!v.trim()) : [];
};

export const backgroundApproaches = (item: BackgroundItem) => {
  const values = property(item, "approachImprovements");
  return Array.isArray(values) ? values.filter(isApproach) : [];
};

export const matchesPower = (background: BackgroundItem, power: BackgroundItem): boolean => {
  const kind = background.type;
  if (!isBackgroundType(kind) || power.type !== (kind === "origin" ? "ability" : "gift")) return false;
  const slug = itemSlug(background),
    powerSlug = itemSlug(power);
  const references = property(background, kind === "origin" ? "abilityReferences" : "giftReferences");
  return (
    !!power.id &&
    validContentSlug(slug) &&
    validContentSlug(powerSlug) &&
    Array.isArray(references) &&
    references.includes(powerSlug) &&
    property(power, kind === "origin" ? "originReference" : "heritageReference") === slug
  );
};

export const duplicateItem = (items: readonly BackgroundItem[], source: BackgroundItem): boolean =>
  items.some(
    (item) =>
      item.type === source.type &&
      (itemSlug(source) ? itemSlug(item) === itemSlug(source) : itemSlug(item) === "" && item.name === source.name)
  );

export const isAppliedItem = (backgrounds: Backgrounds, id: string): boolean =>
  !!id && BACKGROUND_TYPES.some((type) => backgrounds[type].itemId === id || backgrounds[type].powerId === id);

export const planBackground = (
  state: CharacterState,
  items: readonly BackgroundItem[],
  choice: BackgroundChoice
): CharacterState => {
  const background = items.find((item) => item.id === choice.itemId);

  if (!background || !isBackgroundType(background.type)) throw new Error("VILEBORN.Background.InvalidSelection");

  const kind = background.type;

  if (state.backgrounds[kind].itemId) throw new Error("VILEBORN.Background.AlreadyApplied");

  const improvements = property(background, "approachImprovements");

  if (
    !Array.isArray(improvements) ||
    improvements.length !== 2 ||
    !improvements.every(isApproach) ||
    new Set(improvements).size !== 2
  )
    throw new Error("VILEBORN.Background.InvalidImprovements");

  const power = items.find((item) => item.id === choice.powerId);
  if (!power || !matchesPower(background, power)) throw new Error("VILEBORN.Background.InvalidPower");

  if (typeof choice.personality !== "string" || typeof choice.training !== "string")
    throw new Error("VILEBORN.Background.InvalidTraits");

  const personality = choice.personality.trim(),
    training = choice.training.trim();

  if (!personality || !training || state.personality.includes(personality) || state.training.includes(training))
    throw new Error("VILEBORN.Background.InvalidTraits");

  const rawImpulse = property(background, "impulse");

  const impulse = kind === "heritage" && typeof rawImpulse === "string" ? rawImpulse.trim() : "";

  if (kind === "heritage" && !impulse) throw new Error("VILEBORN.Background.MissingImpulse");

  const approaches = { ...state.approaches };

  for (const approach of improvements) {
    const die = approaches[approach];

    if (!isApproachDie(die) || die === 10) throw new Error("VILEBORN.Background.ApproachLimit");

    approaches[approach] = stepDie(die, 1);
  }
  return {
    ...state,
    approaches,
    personality: [...state.personality, personality],
    training: [...state.training, training],
    backgrounds: {
      ...state.backgrounds,
      [kind]: { itemId: choice.itemId, name: background.name, powerId: choice.powerId, powerName: power.name, impulse },
    },
  };
};
