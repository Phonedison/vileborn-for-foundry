export const localize = (
  ...args: Parameters<typeof _loc>
): ReturnType<typeof _loc> => {
  return _loc(...args);
};
