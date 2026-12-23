/// <reference types="@dfreds/foundry-types" />

import type Game from "@client/game.mjs";

declare global {
  var CONFIG: typeof FoundryConfig;
  const game: Awaited<ReturnType<typeof Game.create>>;
  const ui: {
    notifications?: foundry.applications.ui.Notifications;
  };
}

export {};
