import type { Approach } from "../config/approaches.ts";
import type { ConditionId, RestrictedFeature } from "../config/conditions.ts";
import { ACTOR_TYPES } from "../config/system.ts";
import { VilebornCharacterData } from "../data/character-data.ts";
import type { CharacterState } from "../rules/character.ts";
import {
  canAct,
  conditionModifier,
  isFeatureBlocked,
} from "../rules/character.ts";

export class VilebornActor extends foundry.documents.Actor {
  get characterData(): VilebornCharacterData {
    if (
      this.type !== ACTOR_TYPES.character ||
      !(this.system instanceof VilebornCharacterData)
    ) {
      throw new Error("Vileborn character model required");
    }
    return this.system;
  }

  get characterState(): CharacterState {
    return this.characterData.toObject() as unknown as CharacterState;
  }

  get canAct(): boolean {
    return canAct(this.characterState);
  }

  getConditionModifier(
    approach: Approach,
    ignored: readonly ConditionId[] = [],
  ): number {
    return conditionModifier(this.characterState, approach, ignored);
  }

  isFeatureBlocked(
    feature: RestrictedFeature,
    ignored: readonly ConditionId[] = [],
  ): boolean {
    return isFeatureBlocked(this.characterState, feature, ignored);
  }
}
