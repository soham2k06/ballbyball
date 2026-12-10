# alert-dialog

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · migrated.

## Changed

- `components/ui/alert-dialog.tsx`: Overlay→`Backdrop`, Content→`Popup`, Cancel→`Close`. `AlertDialogAction` has no Base UI part; it is a `Close` styled with `buttonVariants()` so it still closes on click.

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/alert-dialog.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- `components/alert-note.tsx`: uses Cancel + its own Button; unchanged.

## Behavior changes

- None. Base UI alert dialogs ignore outside taps, same as Radix.

## Verify by hand

- Delete a player/team: confirm dialog opens, Cancel closes it, Yes shows the spinner and closes when done.
