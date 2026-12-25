import { APPROACHES } from "../config/approaches.ts";
import { planBackground, type BackgroundChoice, type BackgroundItem } from "./backgrounds.ts";
import type { CharacterState } from "./character.ts";

export interface CreationChoice {
  name: string;
  distinguishingMark: string;
  pastEvent: string;
  origin: BackgroundChoice;
  heritage: BackgroundChoice;
}

export const canCreateCharacter = (state: CharacterState, itemCount: number): boolean =>
  itemCount === 0 &&
  state.progression.grants.length === 0 &&
  !state.backgrounds.origin.itemId &&
  !state.backgrounds.heritage.itemId &&
  state.powers.heritageMarks === 0 &&
  state.powers.markedGifts.length === 0 &&
  state.powers.usedAbilities.length === 0 &&
  APPROACHES.every((key) => state.approaches[key] === 6) &&
  state.personality.length === 0 &&
  state.training.length === 0 &&
  state.wounds.length === 0 &&
  !state.outOfPlay &&
  !Object.values(state.conditions).some(Boolean);

export const planCreation = (
  state: CharacterState,
  itemCount: number,
  items: readonly BackgroundItem[],
  choice: CreationChoice
) => {
  if (!canCreateCharacter(state, itemCount)) throw new Error("VILEBORN.Creation.NotFresh");

  const name = choice.name.trim();

  if (!name) throw new Error("VILEBORN.Creation.NameRequired");

  const ids = [choice.origin.itemId, choice.origin.powerId, choice.heritage.itemId, choice.heritage.powerId];

  if (new Set(ids).size !== 4 || ids.some((id) => !id)) throw new Error("VILEBORN.Background.InvalidSelection");

  const selected = ids.map((id) => items.find((item) => item.id === id));

  if (selected.some((item, index) => item?.type !== ["origin", "ability", "heritage", "gift"][index]))
    throw new Error("VILEBORN.Background.InvalidSelection");

  const afterOrigin = planBackground(state, items, choice.origin);
  const next = planBackground(afterOrigin, items, choice.heritage);

  return { ids, next, name, distinguishingMark: choice.distinguishingMark.trim(), pastEvent: choice.pastEvent.trim() };
};
