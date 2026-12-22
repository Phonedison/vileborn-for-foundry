# Vileborn — Phase 02 / Character Data Model (0.2.0)

Unofficial private Foundry VTT v14 system. Source code, not an installable compiled system.

## Starting point

The prior Phase 01 ZIP could not be recovered in this session. This source tree reconstructs the published Phase 01 files and incorporates the requested minimum/verified/maximum fields. Compare with your locally working tree before applying. Preserve your exact manifest compatibility values, dependency pins and any local fixes. No lockfile is included; preserve your working lockfile and regenerate its root metadata with `npm install`.

## Setup and checks

Use Node.js 24.14.1+ in the 24.x line. In a new branch, copy/merge the files into your existing project. Run:

```bash
npm install
npm run typecheck
npm run i18n:check
npm test
npm run build
```

`npm run check` combines typecheck, localization and tests. Node 24 runs the pure TypeScript tests using built-in type stripping, not a separate compiler. TypeScript still checks tests via tsconfig. Do not delete your working package-lock.json unnecessarily. Commit the updated lockfile after validation.

Copy contents of `dist/` to the Foundry user data directory `Data/systems/vileborn/`, not the application directory. Restart Foundry after manifest changes. Use a new development world first.

## Model and rules

See `docs/phase02.md` for rules, architecture, migration and acceptance tests. The UI is intentionally functional. It allows manual editing of approach dice because the creation wizard and progression budget are not implemented yet. Save identity before clicking mechanical actions. Biography is edited as plain textarea content (HTML source, not a rich-text editor). Out-of-play is stored as a separate fourth mark from the ordinary wound list. Return is a deliberate action after the table confirms the narrative prerequisites. The character cannot take tests while out of play; future roll/turn services must enforce `canAct`. No automatic death, combat tracker, Active Effect synchronization, or campaign content is included.

## Validation performed here

14 tests passed (12 rules, 2 mocked service). The pure domain also passed strict TypeScript 5.8.3 typecheck in the available environment. Localization: 52 keys, two languages, parity and literal key scan passed. Node 22.16.0 with `--experimental-strip-types` was used for the test run. npm registry access failed (`EAI_AGAIN`), so the full TypeScript 7 typecheck, Vite 8 build, Foundry v14 execution, real form submission, permissions and multiplayer remain to be verified locally. See `docs/test-results.txt`.
