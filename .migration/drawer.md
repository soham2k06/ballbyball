# drawer

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · vaul replaced by `@base-ui/react/drawer` (opted in, so drawers and dialogs share one layer system).

## Changed

- `components/ui/drawer.tsx`: Root sets `swipeDirection` (default `down`); Content → Portal › Backdrop + Viewport › Popup › Content. Swipe follows `--drawer-swipe-movement-x/y`, the backdrop fades with `--drawer-swipe-progress`. Direction classes are plain classes picked from context so call-site classes (`w-80`, `h-[92dvh]`) still win via tailwind-merge. Your look (rounded top, handle bar, `bg-black/80`) is kept.
- `components/nav.tsx`, `features/match/stats/stats-settings.tsx`: `direction="right"` → `swipeDirection="right"` on the root; `direction` removed from `DrawerContent`.
- `features/match/stats/team-select.tsx`: `data-vaul-no-drag` → `data-base-ui-swipe-ignore`.
- `DrawerTrigger asChild` → `render={<Button/>}` in stats-settings, footer-summary (×2), tools.

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/drawer.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- `vaul` uninstalled.

## Behavior changes

- `shouldScaleBackground` is gone. It never had an effect here (vaul needs a `[vaul-drawer-wrapper]` element the app never had).
- Swipe feel comes from Base UI now (velocity-based release, slightly different easing).

## Verify by hand

- Stats & Settings opens from the right at its usual width; the lineup and squad dialogs open over it, are dimmed, and accept taps/typing.
- Run rate / Overs / Scorecard / Rivalries drawers: swipe down to close; sideways swipe still flips innings; tapping the innings switcher doesn't drag the drawer.
- Phone nav menu opens from the right and closes on link tap.
