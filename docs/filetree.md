vileborn-foundry/
│
├── docs/
│ ├── architecture.md
│ ├── roadmap.md
│ ├── rules-reference.md
│ ├── glossary.md
│ ├── art-direction.md
│ └── decisions/
│
├── public/
│ ├── system.json
│ │
│ ├── lang/
│ │ ├── en.json
│ │ └── pt-BR.json
│ │
│ ├── assets/
│ │ ├── fonts/
│ │ ├── icons/
│ │ │ ├── approaches/
│ │ │ ├── conditions/
│ │ │ ├── origins/
│ │ │ ├── heritages/
│ │ │ └── resources/
│ │ ├── illustrations/
│ │ ├── textures/
│ │ └── ui/
│ │
│ ├── templates/
│ │ ├── actor/
│ │ │ ├── character-sheet.hbs
│ │ │ ├── challenge-sheet.hbs
│ │ │ ├── npc-sheet.hbs
│ │ │ └── parts/
│ │ ├── item/
│ │ ├── dialogs/
│ │ ├── chat/
│ │ ├── applications/
│ │ └── components/
│ │
│ └── packs/
│
├── content/
│ ├── core/
│ │ ├── origins/
│ │ ├── heritages/
│ │ ├── abilities/
│ │ ├── gifts/
│ │ ├── resources/
│ │ └── challenges/
│ └── localization/
│
├── src/
│ ├── @types/
│ │ ├── global.d.ts
│ │ └── foundry.d.ts
│ │
│ ├── config/
│ │ ├── system.ts
│ │ ├── approaches.ts
│ │ ├── conditions.ts
│ │ └── difficulties.ts
│ │
│ ├── data/
│ │ ├── character-data.ts
│ │ ├── challenge-data.ts
│ │ ├── npc-data.ts
│ │ ├── items/
│ │ └── fields/
│ │
│ ├── documents/
│ │ ├── actor.ts
│ │ ├── item.ts
│ │ └── chat-message.ts
│ │
│ ├── rules/
│ │ ├── dice/
│ │ │ ├── pool.ts
│ │ │ ├── test.ts
│ │ │ ├── reaction.ts
│ │ │ ├── dark-test.ts
│ │ │ └── modifiers.ts
│ │ ├── conditions/
│ │ ├── wounds/
│ │ ├── heritage/
│ │ ├── bonds/
│ │ ├── motivations/
│ │ ├── resources/
│ │ ├── challenges/
│ │ └── progression/
│ │
│ ├── services/
│ │ ├── roll-service.ts
│ │ ├── character-service.ts
│ │ ├── challenge-service.ts
│ │ ├── campaign-service.ts
│ │ └── effect-service.ts
│ │
│ ├── sheets/
│ │ ├── character-sheet.ts
│ │ ├── challenge-sheet.ts
│ │ ├── npc-sheet.ts
│ │ └── item/
│ │
│ ├── applications/
│ │ ├── character-creator.ts
│ │ ├── roll-dialog.ts
│ │ ├── darkness-dashboard.ts
│ │ └── campaign-tracker.ts
│ │
│ ├── chat/
│ ├── hooks/
│ ├── settings/
│ ├── migrations/
│ ├── utils/
│ │ ├── i18n.ts
│ │ ├── permissions.ts
│ │ └── logger.ts
│ │
│ ├── styles/
│ │ ├── vileborn.scss
│ │ ├── abstracts/
│ │ ├── base/
│ │ ├── components/
│ │ ├── sheets/
│ │ ├── chat/
│ │ └── themes/
│ │
│ └── vileborn.ts
│
├── tests/
│ ├── unit/
│ ├── integration/
│ └── fixtures/
│
├── scripts/
│ ├── build-packs.mjs
│ ├── validate-i18n.mjs
│ └── deploy.mjs
│
├── .gitignore
├── .env.example
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
└── vitest.config.ts
