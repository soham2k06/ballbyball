# tabs

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · migrated.

## Changed

- `components/ui/tabs.tsx`: Trigger→`Tab`, Content→`Panel`; `data-[state=active]` → `data-[active]`; added `aria-disabled:` styles.

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/tabs.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- Records tabs and the scorecard innings tabs: props unchanged.

## Behavior changes

- Keyboard only: arrow keys now move focus between tabs without switching; Enter/Space switches (Base UI's manual activation). Taps are unaffected.

## Verify by hand

- Records: Runs / Wickets / MVP tabs switch and show the active pill.
- Scorecard drawer: innings tabs switch; sideways swipe still flips innings.
