# Changelog

All notable changes to the Vileborn Foundry VTT system will be documented in this file.

The project follows Semantic Versioning.

## [1.0.0] — Functional system release

- Close the independent functional scope; retain the audited 0.12.0 rules, sheets, API v1 and persisted document formats unchanged.
- Consolidate installation, Portuguese quick-start, module boundaries, known limitations and release instructions.
- Add an explicit distribution validator and a GitHub Actions build/artifact workflow. Publication remains manual; no remote URLs or rights claims are assumed.
- Synchronize system, package and lockfile versions. Preserve 181 automated tests and 327 translation keys per language; no new dependencies, migrations, catalogs or themed artwork.

## [0.12.0] — Stabilization

- Validate and normalize version-1 roll-card data before publication, re-rendering and GM actions. Reconstruct dice, rerolls, bond substitutions, retained dice and totals; reject inconsistent flags and ignore unknown template context keys. Retain compatibility with single-die cards without `keepLimit`/`keptDice`. This is consistency validation, not proof of authenticity.
- Share a local per-message mutation guard between bond support and challenge recording. Recheck ownership and blind-roll prompt restrictions after asynchronous power reservations.
- Recheck source permissions after compendium reads, reject orphaned/misattributed compendium Items and preserve world-definition priority. Revalidate ownership, character state, embedded IDs and selected-source access during creation; preserve compensating cleanup.
- Add 13 regression tests (181 total), preserve 327 localization keys, API v1, functional templates and optional module boundaries. No data migration or new dependencies. Document the remaining release gates in `docs/qa-v0.12.0.md`.

## [0.11.1] — Visual separation (candidate)

- Extract Codex Crepuscular category artwork and design references to the independent visual package; preserve the functional sheet and chat templates in the system.
- Delegate new Item default images to Foundry and retain explicitly supplied images. Validate Item types independently of artwork.
- Replace old system category WebP/SVG assets with neutral compatibility placeholders to preserve existing saved image URLs and the optional Core Book catalog. No document migration or module dependency.
- Keep scoped layout styles and expose optional CSS variables for functional state/track styling. See `docs/visual-boundary.md`.

## [0.11.0] — Modular system (candidate)

- Extract the Core Book catalog, installer and associated content tests to independent `vileborn-core` 0.1.0. No required modules or bundled content in the system.
- Discover permitted world and compendium Item definitions directly, using full compendium UUIDs for selections. World copies take precedence by type/slug. Explicit generic sharing via `flags.vileborn.shareDefinition`; legacy catalog flags remain recognized without migration.
- Publish versioned `game.system.api` Item discovery and copy contract at ready. Review permission and selected source data again at creation confirmation. Base sheets and default artwork remain in the system.
- Existing worlds and embedded documents are not deleted or migrated. See modularization notes for local acceptance. Theme and Apocrypha packages are independent future work.

## [0.10.0] — Core compendia and Egas (candidate)

- Bundled Brazilian Portuguese Core Book catalog: 105 typed Items, 24 Challenge definitions and 6 Egas reference journals; stable identity, reciprocal power references and printed source pages.
- Explicit GM-only installer reads the local catalog outside the served build and creates six native world compendia, locks new packs, keeps GM challenge/setting content private and optionally publishes the four public Item categories in world folders for the existing creation and character sheets. Re-running only creates missing definitions; existing documents and their ownership are not overwritten.
- Actor owners may copy tagged public catalog Items they can observe; custom definitions still require source ownership. No new power automation or artwork. English interface supported; book-derived content remains Portuguese.
- Installation is world-specific and not automatic. Full target build and Foundry acceptance remain required.

## [0.9.0] — Challenges and GM tools (candidate)

- New Challenge Actor subtype with a GM-only functional sheet: name, category, description, source, progress boxes, six approach difficulty adjustments, round count, setback guidance, special rules, and distinct progress triggers and d12 effect rows. Keep Actor permissions at None for players; no hidden text is published to the chat.
- GM can launch a character test from a Challenge Actor, adding its approach modifier to the selected base difficulty and manual adjustment. Challenge-specific darkness rolls evaluate a d12 against the configured table instead of adding the generic darkness setback. The existing normal, reaction, ordinary dark and heritage flows remain unchanged.
- Visible test cards provide GM controls to record successes and setbacks in a Challenge, optionally without advancing progress, and compare two participants’ effective highest results (including ties). A linked challenge roll can only be recorded in that Challenge; ordinary unlinked tests can be assigned explicitly. Re-recording the same message replaces its previous contribution, useful after bond support. The GM adjudicates effects, acknowledges progress triggers and chooses whether overlapping d12 entries apply. No automatic wound or condition is inflicted.
- Progress records, manual corrections, and rounds persist on the Challenge Actor. Updates share the existing local actor queue. Re-record after bond support, rather than counting the same roll manually. No cross-client transaction, automatic turn order, or automated implementation of every monster rule.
- 157 automated tests, 327 localization keys, no new dependencies. Full target build and Foundry acceptance remain required.

## [0.8.0] — Acts and progression (homologated locally)

- Persistent individual advancement records for the three acts: one approach die step, one personality, one training and one additional learned heritage Gift per act. Rapid mode allows one improvement per session and at most three of each category. Only GM controls grant advancements; existing manual character editing remains available.
- GM can advance an individual character and synchronize selected compatible world Maculados to its current stage and session. This is forward-only, preserves individual grants, restores bonds on new acts and resets tracked ability uses on new sessions. Separate Actor updates are not a distributed transaction; retry any failed member after review.
- Dom da Experiência increases the maximum retained character dice to two and three. The keep dialog supports choosing the number of highest eligible dice, including equality successes with setbacks. Reactions keep one die, ordinary darkness remains separate, heritage exploration includes its d12, and bond support recalculates the multi-die result. Older cards default to one kept die. Non-GM blind tests in stages 2–3 require GM execution to avoid revealing an interactive choice.
- Additional Gifts require a matching embedded definition and are recorded independently of the starting Gift. The normal mark/impulse controls apply to all learned Gifts. Learned documents cannot be removed through the normal sheet control.
- GM-controlled Devaneio doses, dependency rolls (d12/d8/d6, threshold 1/2/3 by stage), immediate injection healing or explicit resolution of delayed healing, and spending dependency points for narrative setbacks. Conditions and out-of-play status are preserved. Mission supply, crafting, timing of delayed healing and narrative consequences remain GM-adjudicated; no automatic mission or turn tracker is introduced.
- 145 automated tests, 285 localization keys, no new dependencies. Full target build and Foundry acceptance remain required. Existing actors default to stage 1 and empty advancement history; reconcile manually granted historical advancements rather than replaying them.

## [0.7.0] — Bonds, motivations and resources (homologated locally)

- Persistent per-character social state with empty defaults for existing actors; directional bonds begin at 4, are bounded to 4–10, and are restored by the GM at the start of an act.
- GM-adjudicated bond support on a visible roll card: replace an ordinary adjusted die result only with a higher bond value, preserve the natural roll and darkness die, recompute the outcome, and record the supporter and replacement in the existing chat message. The supporting character's mark is saved first. If the separate chat write fails, reconcile manually rather than retrying automatically.
- Aspiration marks and heals one ordinary wound; duty marks and removes one condition. Confusion blocks motivation use and anger blocks bond support. Meaningful progress restores motivations with GM approval. Duty assignment, bond growth and exceptional weakening are GM controls.
- GM-granted durable and consumable resources appear in test dialogs; the GM adjudicates difficulty using existing controls and removes consumables after use. No fixed resource modifier or individual scripted effects are introduced.
- 130 automated tests, 242 localization keys, no new dependencies. Full target build and live Foundry validation remain required before tagging. Existing roll visibility is preserved; supporting a synthetic token or automating individual power exceptions is deferred. Local mutation queues do not provide distributed transactions.

## [0.6.0] — Powers, marks and impulse (homologated locally)

- Persistent Actor power state: up to three dark heritage marks, marked learned gifts, and used once-per-session abilities. Existing actors receive empty defaults; starting benefits and other actor state are preserved.
- Separate heritage exploration roll: reserve one mark before rolling, choose natural d12 setback threshold 9/6/3 from the new mark count, and include the adjusted d12 in the character's highest result. The d12 is rolled once; ordinary dark tests are unchanged.
- Learned starting gift/ability activation with explicit confirmation, authored descriptions and side effects, per-character usage tracking, stale-preview checks and shared client-local mutation queue. Copied but unchosen powers are not learned.
- Fixed Will reaction difficulty for resisting an impulse (heritage plus gift marks). Failure instructs the table to yield; explicit yielding clears heritage and gift marks without clearing conditions, wounds or ability uses. GM-only per-character session reset clears once-per-session ability uses.
- Localized confirmation dialogs, character controls and native-visibility chat cards. Arbitrary narrative effects, custom limits, trigger timing and consequences remain table-adjudicated; use the existing condition and roll controls to resolve them.
- 118 automated tests and 213 localization keys; no new dependencies. Full target TypeScript 7 build and live Foundry acceptance are required before tagging. The mark remains spent if dice or chat fails after reservation; the mutation queue is local, not distributed. Additional learned powers and scripted individual effects are deferred to subsequent progression/content work.

## [0.5.0] — Character creation assistant (homologated locally)

- Three-step assistant for unused characters: identity and backgrounds, matching powers and traits, then review and confirmation.
- Reuses the background domain rules and client-local mutation queue; copies four owned world Items and records their actual embedded IDs.
- Validates both backgrounds before mutation, rejects stale previews and repeat creation, and attempts compensating deletion of newly created copies if the actor write fails.
- English and Brazilian Portuguese interface; no new dependencies or artwork.
- 104 automated tests and 179 localization keys; local TypeScript 7 build and Foundry V14 acceptance were reported as passed. Copy and Actor update are separate server operations, not a distributed transaction. On a recovery warning inspect the Actor before retrying.

## [0.4.0] — Origins & Dark Heritages (pending local homologation)

### Added

- Four specialized item models: origin, dark heritage, ability and gift, with stable slugs, bibliographic references and category artwork.
- Functional item sheets with rich text, image selection, specific field editing and English/Brazilian Portuguese labels.
- Character item library: independent embedded copies, opening and removing unapplied copies.
- Explicit application of origin and heritage starting benefits: two distinct die steps, one personality, one training, a matching embedded power, and the heritage impulse.
- Persisted application records to prevent accidental reapplication and protect subsequent advancement from source edits.
- Shared client-local mutation queue for background operations and ordinary character commands.
- Localized character integration controls and validation messages.

### Validation

- The previous 84 tests were reproduced on the received source tree; the expanded suite has 98 passing tests in Node.js 22 with type stripping.
- 167 localization keys per language. Pure background and character domain rules pass strict TypeScript 5.8.3 checking.
- Full TypeScript 7/Vite build and Foundry 14.371 acceptance tests are required before tagging the release.

### Known limitations

- Apply starting benefits only when they have not already been assigned manually. Existing actors get blank application records; there is no automatic reconciliation or reversal.
- Source copying through the character sheet requires ownership of the world Item and Actor. The GM can copy definitions for players. Native document operations outside this interface are not intercepted.
- Application records are snapshots; removing an applied document externally does not remove its benefits. Queues are client-local, not distributed transaction locks.
- Powers remain descriptive and their activation, marks, progression and automated effects belong to later phases. Authored Item text is stored as entered; the UI is bilingual, but translated compendium content is not bundled in this release.
- The full Codex Crepuscular identity is deferred until the system is functionally complete.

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
