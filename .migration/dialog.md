# dialog

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · migrated; dims over drawers like before.

## Changed

- `components/ui/dialog.tsx`: Overlay→`Backdrop` (with `forceRender`, so a dialog opened over a drawer or another dialog still dims it, as Radix did), Content→`Popup`. Animations keep `tailwindcss-animate` with `data-[state=open|closed]` → `data-[open]`/`data-[closed]` (Base UI waits for keyframe animations before unmounting).
- `features/match/players-selection/picker-dialog.tsx`: `onOpenAutoFocus` → `initialFocus={false}`; `onEscapeKeyDown`/`onInteractOutside` → `onOpenChange` that calls `details.cancel()` when the pick is mandatory.
- `features/match/scorer/wicket-dialog.tsx`: `onOpenAutoFocus` → `initialFocus={false}`.
- `DialogTrigger asChild` → `render={<Button/>}` in records/date-picker and teams/team-builder.

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/dialog.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- Other dialog consumers pass only `open`/`onOpenChange`; Base UI's `onOpenChange(open, details)` accepts the existing one-arg setters.

## Behavior changes

- Opening a dialog no longer sets `pointer-events: none` on `<body>` (Base UI blocks outside clicks with its own layer). This is the fix for the stuck-clicks bug.

## Verify by hand

- Score: Out → Bowled → pick the new batter → tap anything: it responds.
- Next bowler / new batter picker: Escape and tapping outside do nothing; Undo still works.
- Close a dialog: focus returns to the button that opened it.
