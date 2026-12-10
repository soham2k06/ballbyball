# dropdown-menu

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · migrated to Base UI Menu.

## Changed

- `components/ui/dropdown-menu.tsx`: Content → Portal › Positioner › Popup; Sub/SubTrigger → `SubmenuRoot`/`SubmenuTrigger` (open state `data-[popup-open]`); ItemIndicator → `CheckboxItemIndicator`/`RadioItemIndicator`. The `modal={false}` workaround from the Radix days is gone (Base UI menus never touch `<body>`).
- `DropdownMenuLabel` is now a plain `div`: Base UI's `GroupLabel` throws outside a `Group`, and the nav's account header uses the label on its own.
- Call sites: triggers in dark-mode-toggle, danger-actions, player-card, match-card, team-card use `render={<Button/>}`; the danger-actions "Back" item uses `render={<Link/>}`.

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/dropdown-menu.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- Items still use `onClick` (no Radix `onSelect` usage existed).

## Behavior changes

- **Haptics toggle (danger actions menu): the menu now stays open after toggling.** Base UI checkbox items default `closeOnClick` to false; Radix closed the menu. Not patched; add `closeOnClick` to that item if you prefer the old behavior.
- Menus are modal again by default (scroll locked, outside taps close the menu), matching Radix's default.

## Verify by hand

- Player/match/team card ⋯ → Edit → close dialog → page still responds.
- Match ⋯ menu: Back, Undo, Haptics, Restart all work; Restart opens its confirm dialog.
- Keyboard: arrow keys move through items, Enter activates.
