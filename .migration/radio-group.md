# radio-group

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · migrated (currently unused).

## Changed

- `components/ui/radio-group.tsx`: group from `@base-ui/react/radio-group`, items are `Radio.Root`/`Radio.Indicator`; `disabled:` → `data-[disabled]:`.

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/radio-group.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- No consumers in the app.

## Behavior changes

- None known (unused).

## Verify by hand

- Nothing to check until something uses it.
