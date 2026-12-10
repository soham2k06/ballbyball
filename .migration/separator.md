# separator

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · migrated (currently unused).

## Changed

- `components/ui/separator.tsx`: callable `Separator`; `decorative` dropped (not in Base UI).

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/separator.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- No consumers in the app.

## Behavior changes

- None known (unused).

## Verify by hand

- Nothing to check until something uses it.
