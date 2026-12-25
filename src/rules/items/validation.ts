export const isValidSourcePage = (value: unknown): boolean => {
  return value === null || (typeof value === "number" && Number.isSafeInteger(value) && value >= 1);
};
