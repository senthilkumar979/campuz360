# `@campuz360/ui`

Shared Campuz360 React UI primitives, campus chrome, styles, and pure UI utilities.

## Supported public import paths

| Import path | Boundary | Exports |
| --- | --- | --- |
| `@campuz360/ui` | React (includes `'use client'` modules and server-safe components/helpers) | Named UI components, `useCampusSidebarCollapsed`, action/toast/loader/list-query/rich-text/date helpers, `cn`, and associated types |
| `@campuz360/ui/globals.css` | CSS (app root layout) | Tailwind v4 entrypoint, `@campuz360/config/tailwind-preset.css`, base brand tokens, and shared component styles |

## Key export groups from `@campuz360/ui`

- **Primitives & layout:** `Button`, `Card`, `Badge`, `Input`, `Search`, `Select`, `Label`, `EmptyState`, `Logo`, `ItemCard`, `PageIntro`, `LandingHero`, `DataTable`, `ViewToggle`, `ListViewBar`, `ListToolbar`, `ListPagination`
- **Dialogs & forms:** `FormModal`, `FormDrawer`, `ConfirmDelete`, `ConfirmAction`, `DialogFormFooter`, `RichTextField`, `RichTextView`
- **Campus chrome & feedback:** `ModuleChrome`, `CampusSidebar`, `CampusSidebarBootstrap`, `CampusFooter`, `CampusNotifications`, `CampusModuleIcon`, `CAMPUS_MODULE_IDS`, `CampusDateStamp`, `CampusLoader`, `CampusLoaderGate`, `CampusToaster`, `CampusToastForm`, `CampusFlashToasts`, `CampusCopyButton`, `CampusConnectionToasts`
- **Hook:** `useCampusSidebarCollapsed`
- **Helpers:** `cn`, `campusLoaderKindForClick`, `campusLoaderKindForHref`, `shouldShowCampusLoaderForClick`, `hideCampusPageLoader`, `showCampusPageLoader`, `withCampusPageLoader`, `campusOk`, `campusFail`, `CAMPUS_ACTION_FAILED`, `isCampusActionResult`, `fireCampusToast`, `runCampusAction`, `LIST_PAGE_SIZES`, `buildQueryHref`, `listRange`, `listTotalPages`, `parseListQuery`, `parseListView`, `parsePage`, `parsePageSize`, `parseSortColumn`, `parseSortDir`, `nextSortDir`, `compareSortValues`, `looksLikeHtml`, `richTextToPlain`, `sanitizeRichText`, and campus date formatting helpers

See `src/index.ts` for the exact canonical list of exports and exported types.

## Usage

```ts
import { Button, Card, CampusLoaderGate, cn } from '@campuz360/ui';
import '@campuz360/ui/globals.css';
```

## Boundaries and disallowed imports

- Do **not** import internal files directly (e.g., `@campuz360/ui/src/lib/cn`, `@campuz360/ui/src/components/Button`, or `../../packages/ui/src/...`).
- Internal modules under `src/components/` and `src/lib/` that are not re-exported by `src/index.ts` are private.
- No server-only APIs (`next/headers`, `service_role`) belong in this package.
- Package exports are intentionally explicit with no wildcards (see `package.json`).
