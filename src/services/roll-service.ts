import type { CharacterState } from "../rules/character.ts";
import type { Outcome, Reroll, RollPlan, RollRequest } from "../rules/dice/engine.ts";
import { buildPlan, eligibleRerolls, resolveRoll } from "../rules/dice/engine.ts";

export interface RollAdapter<T> {
  roll(faces: number, count: number): Promise<{ values: number[]; record: T }>;
  chooseReroll(
    plan: RollPlan,
    values: readonly number[],
    eligible: readonly number[],
    heritageDie?: number | null
  ): Promise<number | null>;
}

export interface RollExecution<T> {
  plan: RollPlan;
  outcome: Outcome;
  original: number[];
  records: T[];
}

export const executeRoll = async <T>(
  state: CharacterState,
  request: RollRequest,
  adapter: RollAdapter<T>
): Promise<RollExecution<T>> => {
  const plan = buildPlan(state, request);
  const initial = await adapter.roll(plan.faces, plan.count);
  const records = [initial.record];
  const dark = plan.kind === "dark" ? await adapter.roll(12, 1) : null;

  if (dark) records.push(dark.record);
  if (dark && dark.values.length !== 1) throw new Error("Invalid darkness roll");

  const eligible = eligibleRerolls(plan, initial.values);

  let reroll: Reroll | null = null;

  if (eligible.length) {
    const selected = await adapter.chooseReroll(
      plan,
      initial.values,
      eligible,
      plan.heritage ? (dark?.values[0] ?? null) : null
    );

    const choice = selected === null && plan.edge === "disadvantage" ? eligible[0]! : selected;

    if (choice !== null) {
      if (!eligible.includes(choice)) throw new Error("Invalid reroll choice");

      const next = await adapter.roll(plan.faces, 1);
      if (next.values.length !== 1 || next.values[0] === undefined) throw new Error("Invalid reroll result");

      records.push(next.record);

      reroll = {
        index: choice,
        before: initial.values[choice]!,
        after: next.values[0],
      };
    }
  }

  return {
    plan,
    original: [...initial.values],
    records,
    outcome: resolveRoll(plan, initial.values, dark?.values[0] ?? null, reroll),
  };
};
