---
title: "UKSF web layout system — shell-owned padding, gap-based spacing"
summary: "Every routed page wraps in <app-default-content-areas> + a content-area shell (main/full/side). Shells own 16px padding. Spacing between elements uses gap, not margin."
---

# UKSF web layout system

**TL;DR**: Angular 21 frontend enforces a single-source-of-truth padding/spacing architecture via shared content-area shells. Pages don't set their own outer padding — shells do. Spacing between elements uses `gap`, not `margin`.

## Core rule

**Every routed page wraps in `<app-default-content-areas>` + one of:**

- `<app-main-content-area>` — grid-area `main` (1/1/span 1/span 2), for main column
- `<app-side-content-area>` — grid-area `side` (1/3/span 1/span 1), for right sidebar
- `<app-full-content-area>` — grid-area `2 / 1 / span 1 / span 3`, full-width row

Each shell hard-sets `padding: 16px` on `:host`. Pages never set their own outer padding. `.page-container` / `:host { padding: 16px }` on a page component is the anti-pattern — double padding guaranteed.

## Spacing rules

- **Between sibling elements** — `gap` on a flex/grid parent. Never `margin-bottom` cascading down a list (bloats last item's gap before shell bottom).
- **Inside a component** — `padding` on the element itself.
- **Never `margin`** for inter-element spacing. Project-wide feedback rule.
- **Card lists** inside `mat-accordion` — apply `mat-accordion { display: flex; flex-direction: column; gap: 5px }` on the accordion. Don't put `margin-bottom` on `.mat-mdc-card` or custom card components.
- **Nested card wrappers** (e.g. `<app-command-member-card>`) — never put margin on the component's root element. Let the parent accordion's gap own the spacing.

## Tab-nav page pattern

For routes with a tabbed sub-nav (admin, command, personnel, operations, modpack, units):

```scss
:host {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
}

.nav-bar {
    flex: 0 0 auto;
    padding: 0;
    position: relative;
    z-index: 1;
    box-shadow: 0 0 5px 0 #000;
}

mat-tab-nav-panel {
    display: block;
    flex: 1 1 auto;
    min-height: 0;
    overflow: auto;
}
```

- Nav bar hoisted to the route parent component (not a child route)
- Drop shadow on nav bar (`box-shadow: 0 0 5px 0 #000`)
- Scrolling isolated to `mat-tab-nav-panel` — tabs stay fixed, only the body scrolls
- Child routes provide bare content; they do not re-render `<app-*-page>` or the nav bar

## Full-height content chain (e.g. kanban boards)

For a page whose content should fill remaining viewport height (board columns, dashboards):

Scoped override in the page component:

```scss
:host {
    display: flex;
    flex: 1;
    min-height: 0;

    ::ng-deep {
        app-default-content-areas {
            flex: 1;
            min-height: 0;
            grid-template-rows: auto 1fr;
        }

        app-full-content-area {
            display: flex;
            flex-direction: column;
            min-height: 0;
        }
    }
}
```

This keeps the default shells pure (content-sized `auto` rows) and only forces fill on pages that need it.

## What the shells already own

- `app-default-content-areas` — grid: `grid-template-areas: "main side"; grid-template-columns: 1fr 0.45fr; grid-template-rows: auto`. Collapses to single column below 768px.
- `app-main-content-area` — `grid-area: main; padding: 16px`
- `app-side-content-area` — `grid-area: side; padding: 16px`
- `app-full-content-area` — `grid-area: 2 / 1 / span 1 / span 3; padding: 16px`

## Outliers (kept deliberately)

- `operations-aar` — iframe page, no shell needed
- `board-columns` (kanban) — shell wraps, but board fills height via chain override above
- Any route component that doesn't need the 2-column grid can still wrap in `app-default-content-areas` + `app-full-content-area` and get consistent 16px edge padding for free

## Checklist for a new page

- [ ] Template root is `<app-default-content-areas>` + shell (main/full/side)
- [ ] Component scss has no `:host { padding }` and no outer `.flex-container { padding }` setting edge padding
- [ ] Sibling elements inside the page spaced via `gap` on their flex/grid parent, not `margin`
- [ ] Card lists in `mat-accordion` have `gap` on the accordion, no `margin-bottom` on cards
- [ ] Tab-nav pages follow the 3-block pattern above (host flex column, nav-bar shadow, panel scroll)
- [ ] No `padding-top: 16px` added to "match the top" — shell already owns it

## Component-owned theming (companion rule)

Each component owns its theme rules in its own `.component.scss`. No sibling `*.scss-theme.scss` files (these were collapsed into component scss in `refactor(styles)` commit `97e04a79`). When a component needs colour helpers: `@use 'styles/theme-helpers' as th;` then `th.primary()`, `th.warn()`, `th.fg-base()`, etc. Never hardcode colour values. `::ng-deep` is deprecated but has no replacement — use sparingly for third-party component styling.

## Why

Before consolidation (2026-04-20): every page set its own `padding: 0 16px 16px`, tab-nav children duplicated padding, some pages had `padding-top: 16px` added to "match admin", cards used cascading `margin-bottom` that bloated the last card's gap. Visual drift across the site, double-padding bugs, and last-element spacing inflation.

After consolidation: shells own padding, pages own content, `gap` owns spacing between. One place to change padding globally. No double padding possible if pages follow the rule.
