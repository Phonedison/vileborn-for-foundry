# ADR-001 - TypeScript Module Syntax

**Status:** Accepted

**Context:**
The @dfreds/foundry-types dependency includes .mts source files containing type imports without explicit type modifiers, causing TS1484 errors when verbatimModuleSyntax is enabled.

**Decision:**
Disable verbatimModuleSyntax while maintaining strict type checking and isolatedModules.

All Vileborn source files must continue using explicit type-only imports where appropriate.

**Consequences:**
The project remains compatible with TypeScript 7.0, Vite 8 and Foundry VTT v14 without modifying third-party dependencies.

The compiler no longer enforces explicit type-only imports through verbatimModuleSyntax.

**Future review:**
Reevaluate this decision when the upstream dependency becomes compatible or when ESLint is introduced.
