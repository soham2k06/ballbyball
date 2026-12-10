# button

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · migrated to the real `@base-ui/react/button` primitive.

## Changed

- `components/ui/button.tsx`: `Slot`/`asChild` replaced by `ButtonPrimitive` (supports `render`). `forwardRef` dropped (React 19 passes `ref` as a prop). `ButtonProps` is now a type alias with `className` narrowed to `string` so `cva` keeps working.
- 14 call sites that used `<Button asChild><Link/></Button>` now render `<Link className={buttonVariants(...)}>` (error-page, not-found-page, list-page, no-match-found, match-summary, matches/list, match-card, matches/start, teams/list, add-team, routes/index ×4). Rendering a Link through Base UI's Button would add `role="button"` to the `<a>`, so links stay real links.
- Trigger call sites now use `render={<Button .../>}` instead of `asChild` (see dialog, dropdown-menu, popover, drawer reports).

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/button.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- `loading-button.tsx`: builds on `Button`/`ButtonProps`, compiles unchanged.

## Behavior changes

- None for buttons. Link-buttons are now plain styled `<a>` elements (same look, correct link semantics).

## Verify by hand

- Home page: "Start with players" and "Instant scoring" navigate; long-press shows the link menu.
- Any disabled button still looks dimmed and ignores taps.
