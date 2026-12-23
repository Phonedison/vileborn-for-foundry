import assert from "node:assert/strict";
import test from "node:test";
import { createCharacterState } from "../src/rules/character.ts";
import type { RollRequest } from "../src/rules/dice/engine.ts";
import type { RollAdapter } from "../src/services/roll-service.ts";
import { executeRoll } from "../src/services/roll-service.ts";

const base: RollRequest = {
  kind: "test",
  approach: "strength",
  difficulty: 5,
  personality: false,
  training: false,
  modifier: 0,
  advantages: 0,
  disadvantages: 0,
  darkness: 6,
  objective: "",
};

const mock = (sequence: number[][], choice: number | null) => {
  const calls: string[] = [];
  const adapter: RollAdapter<string> = {
    async roll(faces, count) {
      const values = sequence.shift();
      if (!values) throw Error("No fixture");
      const record = `${count}d${faces}`;
      calls.push(record);
      return { values, record };
    },
    async chooseReroll() {
      calls.push("choose");
      return choice;
    },
  };
  return { adapter, calls };
};

test("dark test evaluates one normal pool, one d12 and at most one reroll", async () => {
  const { adapter, calls } = mock([[2], [6], [5]], 0);
  const r = await executeRoll(
    createCharacterState(),
    { ...base, kind: "dark", advantages: 1 },
    adapter,
  );
  assert.deepEqual(calls, ["1d6", "1d12", "choose", "1d6"]);
  assert.deepEqual(r?.original, [2]);
  assert.deepEqual(r?.outcome.reroll, { index: 0, before: 2, after: 5 });
  assert.equal(r?.outcome.totalSetbacks, 2);
  assert.equal(r?.outcome.successes, 1);
});

test("declining optional reroll preserves original results", async () => {
  const { adapter, calls } = mock([[2]], null);
  const r = await executeRoll(
    createCharacterState(),
    { ...base, advantages: 1 },
    adapter,
  );
  assert.deepEqual(calls, ["1d6", "choose"]);
  assert.equal(r?.outcome.kept.natural, 2);
});

test("closing mandatory reroll selects first eligible die", async () => {
  const { adapter, calls } = mock([[6], [2]], null);
  const r = await executeRoll(
    createCharacterState(),
    { ...base, disadvantages: 1 },
    adapter,
  );
  assert.equal(r.outcome.kept.natural, 2);
  assert.deepEqual(calls, ["1d6", "choose", "1d6"]);
});

test("reaction never prompts reroll choice", async () => {
  const { adapter, calls } = mock([[1, 5]], 0);
  const r = await executeRoll(
    createCharacterState(),
    { ...base, kind: "reaction", advantages: 1 },
    adapter,
  );
  assert.deepEqual(calls, ["2d6"]);
  assert.equal(r?.outcome.reactionPassed, true);
});

test("out-of-play validation precedes any random roll", async () => {
  const { adapter, calls } = mock([], null);
  await assert.rejects(
    executeRoll({ ...createCharacterState(), outOfPlay: true }, base, adapter),
  );
  assert.deepEqual(calls, []);
});
