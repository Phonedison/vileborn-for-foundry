/// <reference types="@dfreds/foundry-types" />

import type { CONFIG as FoundryConfig } from "@client/config.mjs";

declare global {
  var CONFIG: typeof FoundryConfig;
}

export {};
