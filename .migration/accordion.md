# accordion

2026-12-10 · engine (legacy `new-york` style: your own file rewired, your classes kept) · migrated.

## Changed

- `components/ui/accordion.tsx`: Content→`Panel`; chevron rotation keyed on `data-[panel-open]`.
- `tailwind.config.ts`: accordion keyframes now read `--accordion-panel-height`.
- `src/routes/_app/guide.tsx`: `type="single" collapsible` removed (Base UI is single-open and collapsible by default).

Leftover scan: `grep -n "radix-ui\|@radix-ui" components/ui/accordion.tsx` → only `@radix-ui/react-icons` (an icon set, not a primitive) where icons are used.

## Left alone

- None.

## Behavior changes

- None (verified in a browser: one FAQ open at a time, tapping an open one closes it).

## Verify by hand

- Guide page: FAQs open and close with the slide animation.
