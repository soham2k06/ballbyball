# sheet

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · migrated (currently unused).

## Changed

- `components/ui/sheet.tsx`: built on `@base-ui/react/dialog`; Overlay→`Backdrop`, Content→`Popup`; slide animations re-keyed to `data-[open]`/`data-[closed]`.

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/sheet.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- No consumers in the app.

## Behavior changes

- None known (unused).

## Verify by hand

- Nothing to check until something uses it.
