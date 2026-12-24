# Vileborn — Phase 05 / Character Creation (0.5.0 candidate)

Unofficial private system for Foundry VTT v14. This is the development source tree, not a compiled Foundry package.

## Current scope

The first-act dice engine, character state, native roll visibility, four specialized Item models, functional Item sheets and starting background integration are implemented. The full visual identity is deferred. This version is a candidate until the local build and Foundry acceptance tests pass.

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

Copy `dist/` contents to Foundry's user data directory `Data/systems/vileborn/` or keep your existing dist junction. Restart Foundry after manifest changes. Use a backed-up development world. The new `system.backgrounds` records default to blank on existing actors. There is no destructive migration or automatic reapplication. Back up the world before upgrading.

## How to roll

Open an owned Maculado sheet. Choose Test, Reaction or Dark test under an approach. Agree on the difficulty, relevant traits, manual modifiers and advantage/disadvantage sources with the GM. Press Roll. For test rerolls, select one eligible die. Advantage may be declined; closing a mandatory disadvantage prompt selects the first eligible die. Reactions with advantage/disadvantage keep the high/low die automatically. Results and the original rolls are recorded in ChatMessage, with structured flags for future automation. The dialog defaults to the native V14 message mode (IC maps to public for dice) and supports public, GM, blind and self rolls. Blind tests with effective advantage or disadvantage must be made by the GM, to avoid revealing dice in interactive reroll prompts. Blind rolls are client-evaluated: this is native chat visibility, not protection from developer tools. Consequences are still resolved by the table.

## Origin and dark heritage integration

1. Create world Items of types Origin, Dark Heritage, Ability and Gift. Give each a stable, language-neutral slug. In the Origin list the ability slug and on the Ability set the origin slug; do the equivalent for Heritage and Gift. Set exactly two distinct approach improvements for each background and an impulse for the Heritage. Personality and training options are suggestions; custom traits are allowed.
2. Open a new Maculado, scroll to **Origin and dark heritage**, and copy the four world Items to the Actor. The copy control requires ownership of both documents; the GM can copy Items for players. Import compendium definitions into the world first for this workflow.
3. Choose a matching power, enter one personality and one training trait, and apply each background once. Two die steps per background are added to existing approaches; an overlap from d6 reaches d10 after both. The actor receives the new traits, selected power record and heritage impulse. Roll dialogs already read the updated approaches and traits.
4. Close and reopen the sheet or refresh to verify that records persist. Open embedded Items to consult them. Removing unapplied copies does not touch the originals; applied Items cannot be removed from this interface. Editing or externally deleting a source does not replay or reverse benefits.

Only apply to actors whose starting benefits have not already been granted manually. On a legacy character the new records are blank; manually established approaches and traits are not reset. Rejecting a d10 increase, duplicate trait, incomplete background or incorrect power leaves the actor unchanged. The operation has no automatic undo. The same local queue is used for ordinary character mutations; it is not a distributed transaction lock.

UI labels and errors are localized in English and Brazilian Portuguese. Authored Item text is kept as entered, not automatically translated. Use the same stable slug across separately authored localized definitions and keep reciprocal references language independent. Localized compendium population and power execution are future work.

## Character creation assistant

Open a fresh, owned Maculado with all approaches at d6, no traits, conditions, wounds or embedded Items. Click **Create Vileborn**. Choose owned world Origin and Dark Heritage definitions, enter identity, select matching powers and one personality and training per background. Review the resulting dice and impulse, then confirm. Cancel before confirmation to leave the Actor unchanged. The assistant copies the four definitions and writes the starting benefits using the actual embedded IDs. For compendium content, import it into the world first; ask the GM if you lack ownership. Do not use on existing characters. If a write fails after copying, the service attempts to remove only the copies it created. Inspect the Actor before retrying if recovery is reported. This is not a distributed transaction; avoid simultaneous editing from multiple clients.

## Verification

The consolidated source candidate has 104 automated tests and 179 localization keys per language. The tests were run with Node.js 22.16.0 type stripping; the previous phase also passed strict TypeScript checking of its pure domain. The target Node.js 24/TypeScript 7/Vite build and live Foundry 14.371 acceptance tests remain required before tagging `v0.5.0`.

Acceptance checklist: verify a new and existing actor, world copy permissions, correct and incorrect power links, overlapping improvements to d10, custom traits, rejected invalid inputs without partial updates, one-time application, persistence after refresh, embedded Item sheets, removal restrictions, EN/PT-BR, GM/owner/observer behavior, and a roll with an upgraded approach. For previous actors with manually granted benefits, do not reapply the new workflow. Power activation, gift marks, later acts and compendia remain subsequent phases.
