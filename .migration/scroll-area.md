# scroll-area

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · migrated (currently unused).

## Changed

- `components/ui/scroll-area.tsx`: `ScrollAreaScrollbar`/`ScrollAreaThumb` → `Scrollbar`/`Thumb`.

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/scroll-area.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- No consumers in the app.

## Behavior changes

- Radix's `type` prop no longer exists (unused).

## Verify by hand

- Nothing to check until something uses it.
