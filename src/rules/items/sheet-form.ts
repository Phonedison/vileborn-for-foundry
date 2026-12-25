import { isValidSourcePage } from "./validation.ts";

export const parseSourcePage = (raw: string): number | null => {
  const text = raw.trim();
  if (text === "") return null;
  if (!/^\d+$/.test(text)) throw new Error("Invalid source page");

  const value = Number(text);
  if (!isValidSourcePage(value)) throw new Error("Invalid source page");

  return value;
};
