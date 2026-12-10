# tooltip

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · migrated (currently unused).

## Changed

- `components/ui/tooltip.tsx`: Portal › Positioner › Popup with forwarded positioning props; content is now portaled.

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/tooltip.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- No consumers in the app.

## Behavior changes

- `delayDuration` on the provider would now be `delay` (no call sites use it).

## Verify by hand

- Nothing to check until something uses it.
