import { isApproach } from "../../config/approaches.ts";

export const validOriginImprovements = (value: unknown): boolean => {
  return Array.isArray(value) && value.length <= 2 && value.every(isApproach) && new Set(value).size === value.length;
};

export const validContentSlug = (value: unknown): boolean => {
  return typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
};

export const validAbilityReferences = (value: unknown): boolean => {
  return Array.isArray(value) && value.every(validContentSlug) && new Set(value).size === value.length;
};
