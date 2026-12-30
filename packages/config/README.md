# `@campuz360/config`

Shared TypeScript and Tailwind v4 configuration presets for the Campuz360 workspace.

## Supported public import paths

| Import path | Used in | Purpose |
| --- | --- | --- |
| `@campuz360/config/tsconfig.base.json` | `packages/*/tsconfig.json` | Strict TypeScript base config (`moduleResolution: "bundler"`, `noUncheckedIndexedAccess: true`) |
| `@campuz360/config/tsconfig.next.json` | `apps/*/tsconfig.json` | Extends `tsconfig.base.json` and adds the Next.js TS plugin |
| `@campuz360/config/tailwind-preset.css` | `packages/ui/src/globals.css` | Brand colors, semantic tokens, system font stack, and body text size (`@theme`) |

## Usage

```json
// apps/<mfe>/tsconfig.json
{
  "extends": "@campuz360/config/tsconfig.next.json"
}
```

```json
// packages/<pkg>/tsconfig.json
{
  "extends": "@campuz360/config/tsconfig.base.json"
}
```

```css
/* packages/ui/src/globals.css */
@import '@campuz360/config/tailwind-preset.css';
```

## Boundaries and disallowed imports

- Do **not** extend or import config files via relative paths (e.g., `../../packages/config/tsconfig.next.json`).
- Contains configuration and CSS tokens only — no runtime JS/TS code, secrets, or server/client helpers.
- Package exports are intentionally explicit with no wildcards (see `package.json`).
