# form

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · Slot replaced with Base UI `useRender`.

## Changed

- `components/ui/form.tsx`: `FormControl` uses `useRender` to put `id`/`aria-describedby`/`aria-invalid` on its single child; `FormLabel` typed from the native `Label`.

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/form.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- react-hook-form wiring unchanged.

## Behavior changes

- None.

## Verify by hand

- Submit an empty player/team name: the error shows and the input is marked invalid.
