# avatar

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · migrated (currently unused).

## Changed

- `components/ui/avatar.tsx`: Root/Image/Fallback map 1:1.

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/avatar.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- No consumers in the app.

## Behavior changes

- `delayMs` would now be `delay` (unused).

## Verify by hand

- Nothing to check until something uses it.
