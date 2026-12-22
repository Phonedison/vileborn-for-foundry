# Vileborn — Phase 01

Private, unofficial Foundry VTT v14 system. This is an uncompiled source proposal, not an installable Foundry system yet.

## Development

Use Node.js 24.14.1 or later in the 24.x series. Run `npm install`, `npm run check`, and `npm run build`. Commit the newly generated package-lock.json. Subsequent installs should use `npm ci`. Copy the contents of `dist/` to the Foundry user data directory `Data/systems/vileborn/` (not the application installation directory). Restart Foundry after manifest changes; use a new test world.

`npm run dev` watches the bundle, not the Foundry runtime; refresh the browser after rebuilds. Changes in public assets may require restarting the watcher or rebuilding manually.

## Validation

English and Brazilian Portuguese translation parity and literal keys currently referenced by TS/HBS were checked. Registry access was blocked in the preparation environment, so dependency installation, TypeScript 7 compilation, Vite output and the Foundry runtime still require local validation. The original HP/Resolve schema is intentionally retained as a prototype only. No rules or campaign contents have been implemented.
