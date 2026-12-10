# project

2026-12-10 · whole-project migration on branch `base-ui-migration` · all Radix primitives and vaul removed.

## Dependencies

- Added `@base-ui/react@^1.9.0`.
- Removed every `@radix-ui/react-*` primitive and `vaul`. Kept `@radix-ui/react-icons` (an icon set, used by several wrappers).
- `date-fns` 3 → 4 and `react-day-picker` 8 → 9: Base UI declares an optional `date-fns@^4` peer that day-picker 8 (`date-fns <=3`) blocks.

## App-code sweep

29 `asChild` call sites converted (`render` for triggers/menu items, styled `Link` for link-buttons), 3 Radix focus/dismiss handlers moved to Base UI equivalents, 1 accordion `type/collapsible`, 2 drawer `direction` props, 1 vaul no-drag attribute. No `data-[state=...]` or `--radix-*` hooks remain outside `table.tsx`, whose `data-state=\"selected\"` is shadcn's own row hook.

## Result

- `tsc` clean, 126/126 tests, production build clean (no Tailwind warnings).
- Browser checks (Playwright, iPhone 13 emulation, real wrappers): popover→dialog, menu→dialog, dialog inside drawer, required picker, app switch, swipe-to-close, accordion, calendar, link-buttons. `<body>` is never left with `pointer-events: none`.
- Style is still `new-york` in `components.json` (legacy, there is no base variant): `shadcn add` will keep delivering Radix versions. Add new components from a `base-*` style URL or port them by hand.

0 wrappers remain on Radix.
