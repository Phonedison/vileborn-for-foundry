# Vileborn — Phase 03 / Dice & Roll Engine (0.3.0)

Unofficial private system for Foundry VTT v14. This is the development source tree, not a compiled Foundry package.

## Starting point

This release extends the actual Phase 02 ZIP, with the corrections discussed during local testing: three compatibility fields in the manifest, explicit initial values for nested schemas, explicit NumberField generics, global Game/UI types, localization and notification helpers, the InvalidCommand translation, and `verbatimModuleSyntax: false`. The targeted Handlebars override is included as previously proposed; confirm your audit locally. Preserve any additional changes you made locally, exact verified build, deployment configuration, and working package-lock.json.

## Install and validate

Use Node.js 24.14.1 or later in the 24.x line. Copy or merge this source into a separate branch of your working project (do not overwrite .git or your local lockfile).

```powershell
npm install
npm ls handlebars --all
npm audit
npm run typecheck
npm run i18n:check
npm test
npm run build
```

Copy `dist/` contents to Foundry's user data directory `Data/systems/vileborn/` or keep your existing dist junction. Restart Foundry after manifest changes. Use a backed-up development world. No new persisted character fields are required; no new data migration is planned.

## How to roll

Open an owned Maculado sheet. Choose Test, Reaction or Dark test under an approach. Agree on the difficulty, relevant traits, manual modifiers and advantage/disadvantage sources with the GM. Press Roll. For test rerolls, select one eligible die. Advantage may be declined; closing a mandatory disadvantage prompt selects the first eligible die. Reactions with advantage/disadvantage keep the high/low die automatically. Results and the original rolls are recorded in ChatMessage, with structured flags for future automation. The dialog defaults to the native V14 message mode (IC maps to public for dice) and supports public, GM, blind and self rolls. Blind tests with effective advantage or disadvantage must be made by the GM, to avoid revealing dice in interactive reroll prompts. Blind rolls are client-evaluated: this is native chat visibility, not protection from developer tools. Consequences are still resolved by the table.

See `docs/phase03.md` for rules, architecture, integration limits and acceptance tests. See `docs/phase02.md` for the prior data model. The Phase 03 roll engine implements first-act test resolution. Later acts, Heritage exploration, abilities, gifts, opposition orchestration, GM-authoritative requests and challenge-specific effects will be implemented in later phases.

## Verification in this environment

40 automated tests passed (14 prior, 21 dice engine, 5 roll service), using Node.js 22.16.0 with experimental type stripping. Strict TypeScript 5.8.3 check of pure domain and roll service passed. Translation check: 92 keys per language. npm registry access failed with EAI_AGAIN; full TypeScript 7, Vite 8 build, actual Foundry rendering and multiplayer validation must be performed locally. Do not treat manifest verified as confirmation that this new release has been tested in Foundry.
