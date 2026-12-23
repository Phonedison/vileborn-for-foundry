# Changelog

All notable changes to the Vileborn Foundry VTT system will be documented in this file.

The project follows Semantic Versioning.

## [0.3.1] — Stabilization

### Added

- Independent roll form parser.
- Validation of malformed numeric and boolean inputs.
- Foundry V14 native message visibility modes.
- Roll visibility selector.
- English and Brazilian Portuguese validation messages.
- Eleven additional automated regression tests.
- Multiplayer validation scenarios.

### Changed

- Roll dialog input handling.
- Chat message creation using the native messageMode API.
- Blind roll handling for interactive rerolls.
- Technical documentation and validation procedures.

### Fixed

- Invalid numeric form values being silently converted.
- Unsafe roll parameters reaching the rules engine.
- Roll messages previously being forced into public visibility.
- Potential visual disclosure of blind roll results through interactive reroll dialogs.

### Validation

- Foundry VTT 14.371.
- TypeScript 7.0.2.
- 51 automated tests passed.
- 99 localization keys across two languages.
- Seven multiplayer validation scenarios passed.

### Known limitations

- First-act dice resolution only.
- Blind interactive rerolls require GM execution.
- Character mutation queues remain client-local.
- Native chat visibility does not guarantee secrecy against client inspection.
- Remaining manual visibility and form validation checks are tracked in the validation report.

## [0.3.0] — Dice & Roll Engine

- First-act tests.
- Reactions.
- Dark tests.
- Advantages and disadvantages.
- Manual modifiers.
- Chat roll cards.
- Initial dice engine automated tests.

## [0.2.0] — Character Data

- Character data model.
- Six approaches.
- Personality and training.
- Conditions and wounds.
- Out-of-play state.
- Initial character sheet.

## [0.1.0] — Foundation

- Foundry VTT V14 system manifest.
- TypeScript project structure.
- Vite build pipeline.
- SCSS and Handlebars.
- English and Brazilian Portuguese localization.
