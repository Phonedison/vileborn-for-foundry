# File Tree: vileborn-foundry

**Generated:** 25/12/2026, 14:23:26
**Root Path:** `e:\foundry-vtt\vileborn-foundry`

```
├── 📁 artwork
│   └── 📁 masters
│       └── 📁 categories
│           ├── 🖼️ ability.png
│           ├── 🖼️ gift.png
│           ├── 🖼️ heritage.png
│           └── 🖼️ origin.png
├── 📁 content
│   ├── 📁 core
│   │   ├── 📁 abilities
│   │   ├── 📁 challenges
│   │   ├── 📁 gifts
│   │   ├── 📁 heritages
│   │   ├── 📁 origins
│   │   └── 📁 resources
│   └── 📁 localization
├── 📁 docs
│   ├── 📁 decisions
│   │   └── 📝 ADR-001-typescript-module-syntax.md
│   ├── 📁 design
│   │   ├── 📝 art-002-export.md
│   │   ├── 📝 art-003-glyphs.md
│   │   ├── 📝 art-direction.md
│   │   ├── ⚙️ asset-catalog.json
│   │   ├── 📝 asset-roadmap.md
│   │   ├── 📝 asset-specification.md
│   │   └── 📝 color-palette.md
│   └── 📝 filetree.md
├── 📁 public
│   ├── 📁 assets
│   │   ├── 📁 fonts
│   │   ├── 📁 icons
│   │   │   ├── 📁 approaches
│   │   │   ├── 📁 categories
│   │   │   │   ├── 🖼️ category-ability.svg
│   │   │   │   ├── 🖼️ category-gift.svg
│   │   │   │   ├── 🖼️ category-heritage.svg
│   │   │   │   └── 🖼️ category-origin.svg
│   │   │   ├── 📁 conditions
│   │   │   ├── 📁 heritages
│   │   │   ├── 📁 origins
│   │   │   └── 📁 resources
│   │   ├── 📁 illustrations
│   │   ├── 📁 items
│   │   │   └── 📁 categories
│   │   │       ├── 🖼️ ability-thumb.webp
│   │   │       ├── 🖼️ ability.webp
│   │   │       ├── 🖼️ gift-thumb.webp
│   │   │       ├── 🖼️ gift.webp
│   │   │       ├── 🖼️ heritage-thumb.webp
│   │   │       ├── 🖼️ heritage.webp
│   │   │       ├── 🖼️ origin-thumb.webp
│   │   │       └── 🖼️ origin.webp
│   │   ├── 📁 textures
│   │   └── 📁 ui
│   ├── 📁 lang
│   │   ├── ⚙️ en.json
│   │   └── ⚙️ pt-BR.json
│   ├── 📁 packs
│   ├── 📁 templates
│   │   ├── 📁 actor
│   │   │   ├── 📁 parts
│   │   │   ├── 📄 challenge-sheet.hbs
│   │   │   └── 📄 character-sheet.hbs
│   │   ├── 📁 applications
│   │   ├── 📁 chat
│   │   │   ├── 📄 power.hbs
│   │   │   └── 📄 roll.hbs
│   │   ├── 📁 components
│   │   ├── 📁 dialogs
│   │   │   ├── 📄 bond.hbs
│   │   │   ├── 📄 challenge-target.hbs
│   │   │   ├── 📄 creation-backgrounds.hbs
│   │   │   ├── 📄 creation-choices.hbs
│   │   │   ├── 📄 creation-review.hbs
│   │   │   ├── 📄 keep.hbs
│   │   │   ├── 📄 opposition-result.hbs
│   │   │   ├── 📄 power.hbs
│   │   │   ├── 📄 progression-group.hbs
│   │   │   ├── 📄 reroll.hbs
│   │   │   └── 📄 roll.hbs
│   │   ├── 📁 item
│   │   └── 📁 items
│   │       └── 📄 item-sheet.hbs
│   └── ⚙️ system.json
├── 📁 scripts
│   └── 📄 validate-i18n.mjs
├── 📁 src
│   ├── 📁 @types
│   │   └── 📄 global.d.ts
│   ├── 📁 applications
│   │   ├── 📄 creation-dialog.ts
│   │   ├── 📄 keep-dialog.ts
│   │   ├── 📄 power-dialog.ts
│   │   ├── 📄 progression-group-dialog.ts
│   │   └── 📄 roll-dialog.ts
│   ├── 📁 chat
│   │   ├── 📄 power-card.ts
│   │   ├── 📄 roll-card.ts
│   │   └── 📄 visibility.ts
│   ├── 📁 config
│   │   ├── 📄 approaches.ts
│   │   ├── 📄 conditions.ts
│   │   └── 📄 system.ts
│   ├── 📁 data
│   │   ├── 📁 fields
│   │   │   └── 📄 source-field.ts
│   │   ├── 📁 items
│   │   │   ├── 📄 ability-data.ts
│   │   │   ├── 📄 gift-data.ts
│   │   │   ├── 📄 heritage-data.ts
│   │   │   ├── 📄 item-data.ts
│   │   │   └── 📄 origin-data.ts
│   │   ├── 📄 challenge-data.ts
│   │   └── 📄 character-data.ts
│   ├── 📁 documents
│   │   ├── 📄 actor.ts
│   │   └── 📄 item.ts
│   ├── 📁 hooks
│   ├── 📁 migrations
│   ├── 📁 rules
│   │   ├── 📁 abilities
│   │   │   └── 📄 validation.ts
│   │   ├── 📁 bonds
│   │   ├── 📁 challenges
│   │   ├── 📁 conditions
│   │   ├── 📁 dice
│   │   │   ├── 📄 engine.ts
│   │   │   └── 📄 form.ts
│   │   ├── 📁 gifts
│   │   │   └── 📄 validation.ts
│   │   ├── 📁 heritage
│   │   │   └── 📄 validation.ts
│   │   ├── 📁 items
│   │   │   ├── 📄 sheet-fields.ts
│   │   │   ├── 📄 sheet-form.ts
│   │   │   └── 📄 validation.ts
│   │   ├── 📁 motivations
│   │   ├── 📁 origins
│   │   │   └── 📄 validation.ts
│   │   ├── 📁 progression
│   │   ├── 📁 resources
│   │   ├── 📁 wounds
│   │   ├── 📄 backgrounds.ts
│   │   ├── 📄 challenges.ts
│   │   ├── 📄 character.ts
│   │   ├── 📄 creation.ts
│   │   ├── 📄 powers.ts
│   │   ├── 📄 progression.ts
│   │   └── 📄 social.ts
│   ├── 📁 services
│   │   ├── 📄 background-service.ts
│   │   ├── 📄 challenge-service.ts
│   │   ├── 📄 character-service.ts
│   │   ├── 📄 creation-service.ts
│   │   ├── 📄 power-service.ts
│   │   ├── 📄 progression-service.ts
│   │   ├── 📄 roll-service.ts
│   │   └── 📄 social-service.ts
│   ├── 📁 settings
│   ├── 📁 sheets
│   │   ├── 📁 items
│   │   │   └── 📄 item-sheet.ts
│   │   ├── 📄 challenge-sheet.ts
│   │   └── 📄 character-sheet.ts
│   ├── 📁 styles
│   │   ├── 📁 abstracts
│   │   ├── 📁 base
│   │   ├── 📁 chat
│   │   ├── 📁 components
│   │   ├── 📁 sheets
│   │   ├── 📁 themes
│   │   └── 🎨 vileborn.scss
│   ├── 📁 utils
│   │   ├── 📄 i18n.ts
│   │   └── 📄 notifications.ts
│   └── 📄 vileborn.ts
├── 📁 tests
│   ├── 📁 fixtures
│   ├── 📁 integration
│   ├── 📁 unit
│   ├── 📄 ability-data.test.ts
│   ├── 📄 background-service.test.ts
│   ├── 📄 backgrounds.test.ts
│   ├── 📄 challenges.test.ts
│   ├── 📄 character-service.test.ts
│   ├── 📄 character.test.ts
│   ├── 📄 creation.test.ts
│   ├── 📄 dice-engine.test.ts
│   ├── 📄 gift-data.test.ts
│   ├── 📄 heritage-data.test.ts
│   ├── 📄 item-assets.test.ts
│   ├── 📄 item-registration.test.ts
│   ├── 📄 item-sheet-fields.test.ts
│   ├── 📄 item-sheet-form.test.ts
│   ├── 📄 item-source.test.ts
│   ├── 📄 origin-data.test.ts
│   ├── 📄 powers.test.ts
│   ├── 📄 progression.test.ts
│   ├── 📄 roll-form.test.ts
│   ├── 📄 roll-service.test.ts
│   ├── 📄 roll-visibility.test.ts
│   └── 📄 social.test.ts
├── ⚙️ .gitignore
├── ⚙️ .nvmrc
├── ⚙️ .prettierignore
├── ⚙️ .prettierrc
├── 📝 CHANGELOG.md
├── 📝 README.md
├── ⚙️ package-lock.json
├── ⚙️ package.json
├── ⚙️ tsconfig.json
└── 📄 vite.config.ts
```

---

_Generated by FileTree Pro Extension_
