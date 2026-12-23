import type { RollRequest } from "../rules/dice/engine.ts";
import { resolveEdge } from "../rules/dice/engine.ts";

export const MESSAGE_MODES = ["public", "gm", "blind", "self"] as const;
export type MessageMode = (typeof MESSAGE_MODES)[number];

export const parseMessageMode = (value: unknown): MessageMode => {
  for (const mode of MESSAGE_MODES) if (value === mode) return mode;
  throw new Error("Invalid message mode");
};

export const defaultMessageMode = (value: unknown): MessageMode =>
  value === "ic" ? "public" : parseMessageMode(value);

export const requiresGMReroll = (
  mode: MessageMode,
  isGM: boolean,
  request: Pick<RollRequest, "kind" | "advantages" | "disadvantages">
): boolean =>
  mode === "blind" &&
  !isGM &&
  request.kind !== "reaction" &&
  resolveEdge(request.advantages, request.disadvantages) !== "neutral";
