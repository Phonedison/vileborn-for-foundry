# Vileborn — Phase 07 / Bonds, Motivations and Resources (0.7.0 candidate)

Unofficial private system for Foundry VTT v14. This is the development source tree, not a compiled Foundry package.

## Current scope

The first-act dice engine, character state, native roll visibility, four specialized Item models, functional Item sheets and starting background integration are implemented. The creation assistant and tracked starting powers are implemented. The full visual identity is deferred. This version is a candidate until the local build and Foundry acceptance tests pass.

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

UI labels and errors are localized in English and Brazilian Portuguese. Authored Item text is kept as entered, not automatically translated. Use the same stable slug across separately authored localized definitions and keep reciprocal references language independent. Localized compendium population and individualized scripted power effects are future work.

## Character creation assistant

Open a fresh, owned Maculado with all approaches at d6, no traits, conditions, wounds or embedded Items. Click **Create Vileborn**. Choose owned world Origin and Dark Heritage definitions, enter identity, select matching powers and one personality and training per background. Review the resulting dice and impulse, then confirm. Cancel before confirmation to leave the Actor unchanged. The assistant copies the four definitions and writes the starting benefits using the actual embedded IDs. For compendium content, import it into the world first; ask the GM if you lack ownership. Do not use on existing characters. If a write fails after copying, the service attempts to remove only the copies it created. Inspect the Actor before retrying if recovery is reported. This is not a distributed transaction; avoid simultaneous editing from multiple clients.

## Powers and impulse (Core Book pp. 114–115, 126–131)

- Use a Maculado with an applied origin/heritage and its chosen embedded starting power. The **Powers and impulse** section lists learned powers only. Copying candidate Items does not grant them. Existing actors keep all prior data; `system.powers` starts empty. For a legacy actor with manually assigned benefits, do not replay benefits to populate missing records.
- Click **Explore heritage** beneath an approach, distinct from an ordinary dark test. Confirm the intended feat with the GM. The new mark sets the d12 setback threshold to 9+, 6+, then 3+. The d12 is included (with the character's modifier) when selecting the highest result; its own setback uses the natural result. The d12 is rolled once, and only the usual approach dice are eligible for the existing reroll flow. At three marks exploration is unavailable until yielding. Canceling the initial dialog spends no mark; after the valid roll is confirmed and the mark saved, a dice/chat failure does not refund it automatically. Consult the GM before retrying. Ordinary dark tests still have a freely selected intensity and their d12 never grants a success or spends a mark.
- Use a learned Gift from the powers section. Read the effect, requirements and side effect, then confirm only if appropriate. The gift is marked once, unavailable until yielding, and the event is recorded in chat using the chosen native message mode. Resolve the authored effects with the GM; use existing condition and roll controls for mechanical consequences. An ability with no declared limit is usable repeatedly; a once-per-session ability is recorded once until the GM resets that character at a new session. Custom limits are adjudicated manually. This version does not execute arbitrary text or automation metadata.
- When the GM provokes the impulse, click **Resist impulse** to roll a Will reaction at a fixed difficulty equal to heritage marks plus marked gifts (not used abilities). Success keeps marks; failure is shown in the chat and requires the table to yield. Click **Yield to impulse** (also available voluntarily) to narrate the loss of control and clear all heritage and gift marks. The explicit confirmation is intentional, including for blind rolls; the system does not reveal a hidden outcome through an automatic mark reset. Yielding grants no successes. The GM adjudicates consequences and prevents repeated resistance to the same provocation. Conditions, wounds and ability use records are unaffected.
- Owners/GM can activate, explore, resist and yield while in play; only the GM can reset tracked ability uses at a new session. Observers see the current status. Messages honor native visibility; persisted Actor state is not private to observers who can read the Actor. If chat publication fails after an action commits, inspect the state instead of retrying automatically. All state writes share a client-local queue; avoid simultaneous edits from multiple clients. If a learned power is externally deleted, its existing marks still contribute to the impulse until yielding; the unavailable document cannot be activated. The later progression phase will extend acquisitions beyond starting powers.

## Bonds, motivations and resources (Core Book pp. 132–135, 140–141)

- On the character sheet, add a bond to another visible world Maculado. The GM may configure these for all characters. Each bond begins at 4, is directional and identifies the other Actor by UUID. The GM increases it after meaningful shared experiences, decreases it after serious betrayal, and resets marks at the beginning of an act. Bounds are 4–10; no automatic act tracking yet.
- After a test or reaction, a GM can select **Support with a bond** on its visible chat card, with the supporting player's agreement. Only an unmarked bond towards the roller can be used, and only to replace an ordinary die's adjusted result with a higher bond value. Anger and out-of-play block support. The original natural dice, rerolls, d12 and message visibility are unchanged. The outcome and audit history are updated on the same card. Resolve support before proceeding with narrative consequences. The Actor mark and message update are separate writes: inspect and reconcile manually if the card update fails. World Actors are supported; unlinked token actors are not supported by the automated bond workflow. Avoid simultaneous GM edits.
- Configure aspiration (owner initially) and duty (GM). On appropriate narrative occasions, use aspiration to heal one ordinary wound or duty to clear one current condition. A marked motivation cannot be used again until the GM restores it for meaningful progress. Confusion prevents both uses. Changing a motivation is a separate GM-approved operation and does not automatically clear its mark. No automatic return to play occurs.
- The GM grants resources with descriptions and optional consumable status. Resources appear in the test dialog as a reminder; the GM sets the applicable difficulty through the existing difficulty adjustment and removes a consumable after it is used. No automatic modifier, automatic consumption, ordinary equipment economy or arbitrary scripted power effects. Individual ability exceptions remain table-adjudicated.

## Verification

The consolidated source candidate has 130 automated tests and 242 localization keys per language. The tests were run with Node.js 22.16.0 type stripping, including all 118 tests from the locally homologated v0.6.0. The target Node.js 24/TypeScript 7/Vite build and live Foundry 14.371 acceptance tests remain required before tagging `v0.7.0`.

Acceptance checklist: verify a new and existing actor, world copy permissions, correct and incorrect power links, overlapping improvements to d10, custom traits, rejected invalid inputs without partial updates, one-time application, persistence after refresh, embedded Item sheets, removal restrictions, EN/PT-BR, GM/owner/observer behavior, and a roll with an upgraded approach. For previous actors with manually granted benefits, do not reapply the new workflow. Check the new gift and ability controls, heritage thresholds and fourth-use rejection, ordinary dark tests, d12 success and natural setback, fixed impulse difficulty, success and failure, explicit yielding, GM-only session reset, cancellation, ownership, chat visibility and refresh persistence. Later acts, additional acquisitions, individual scripted effects and compendia remain subsequent phases.
