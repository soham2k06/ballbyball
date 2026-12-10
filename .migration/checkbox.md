# checkbox

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · migrated.

## Changed

- `components/ui/checkbox.tsx`: `data-[state=checked]` → `data-[checked]`; `disabled:` → `data-[disabled]:` (Base UI renders a `<span>`; `id` goes to its hidden input, so `<label htmlFor>` still works).

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/checkbox.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- start-update-dialog and the team builder pass `checked`/`onCheckedChange`; the extra `details` argument is ignored by their handlers.

## Behavior changes

- None (verified: a checkbox inside its own label toggles once per tap).

## Verify by hand

- Start match → "Last player can bat alone": tapping the box or its text toggles it once.
