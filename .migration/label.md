# label

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · replaced with a native `<label>` (Base UI has no Label primitive).

## Changed

- `components/ui/label.tsx`: native `<label>`; added `peer-data-[disabled]:` alongside `peer-disabled:` for Base UI checkboxes.

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/label.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- Consumers unchanged.

## Behavior changes

- None.

## Verify by hand

- Tapping a field label focuses its input.
