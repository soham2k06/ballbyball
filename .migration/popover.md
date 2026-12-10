# popover

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · migrated to Portal › Positioner › Popup.

## Changed

- `components/ui/popover.tsx`: positioning props (`side`, `sideOffset`, `align`, `alignOffset`) declared, destructured and forwarded to `Positioner`; `origin-[var(--transform-origin)]`. `PopoverAnchor` removed: unused, and Base UI has no anchor part.
- `PopoverTrigger asChild` → `render={<Button/>}` in the Out, Extras and manual-runs popovers.

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/popover.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- `modal` on the Out/Extras popovers kept; Base UI supports it.

## Behavior changes

- Modal popovers no longer touch `<body>` styles.

## Verify by hand

- Out, Extras and the manual-runs key each open above/below their button and close on outside tap.
