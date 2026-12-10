# calendar

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · rewritten for react-day-picker v9 (needed: Base UI's optional date-fns 4 peer conflicts with day-picker 8).

## Changed

- `components/ui/calendar.tsx`: v8 class keys mapped to v9 (`caption`→`month_caption`, `table`→`month_grid`, `cell`/`day`→`day`/`day_button`, `day_*` modifiers → `selected`/`range_*`/`today`/`outside`/`disabled`), `IconLeft/IconRight` → `Chevron`; nav arrows dim via `aria-disabled`.
- `features/records/date-picker.tsx`: `toDate` (deprecated) → `endMonth` + `disabled={{ after: today }}`.

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/calendar.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- `date-fns` 3 → 4: `format`, `startOfMonth`, `parseISO` etc. are unchanged in v4; tests pass.

## Behavior changes

- None intended (verified range selection, today marker, future days disabled).

## Verify by hand

- Records → date filter: pick a range, presets work, can't go past this month.
