---
name: ui-components
description: Build or change UI in ballbyball using Base UI primitives, Tailwind v3, and the components/ui kit. Use when adding dialogs, drawers, popovers, menus, forms, or new shadcn-style components, or when fixing layout, mobile, or interaction bugs.
---

# UI in ballbyball

## Primitives

- `components/ui/*` wrap **`@base-ui/react`** (Radix and vaul were removed in 42ec58a). Use these wrappers. Don't import `@base-ui/react` directly in features unless you're adding a new wrapper.
- **Don't run `npx shadcn add`.** `components.json` is legacy `new-york`, so it installs Radix versions. To add a component, port it by hand from shadcn's Base UI registry (`base-*` variants) and match the existing wrappers. `.migration/*.md` documents each port and its gotchas.
- `@radix-ui/react-icons` is still installed, but only for icons. Prefer `lucide-react`.

## Tailwind v3 (not v4)

- Base UI exposes state as data attributes. Write them as **`data-[open]:`**, **`data-[starting-style]:`**, **`data-[ending-style]:`**, `data-[checked]:`, `data-[disabled]:`, and so on. Don't use v4 shorthand like `data-open:`.
- Theme colours are CSS variables (`bg-background`, `text-muted-foreground`, `border-input`, ...) from `src/styles.css` and `tailwind.config.ts`. Dark mode is class-based via `next-themes`.
- Merge classes with `cn()` from `@/lib/utils`.

## Patterns already in use

- Link styled as a button: `<Link className={buttonVariants({ variant: "outline" })}>`. **Not** `<Button render={<Link />}>`, which adds `role="button"`.
- Responsive dialog: `Dialog` on desktop, `Drawer` on mobile, picked with `useMediaQuery` (`lib/hooks/use-media-query.ts`).
- Forms: react-hook-form + zod + `components/ui/form.tsx`. Submit with `LoadingButton`.
- Toasts: `sonner`. Haptics: `lib/haptics.ts` (the scorer uses them).
- Loading states: dedicated `skeleton.tsx` components sized to match the real content, so the layout doesn't jump. Several past fixes were about layout shift, so keep skeletons the same size.
- Drag and drop (dnd-kit): drag only by a grip handle, so touch scrolling still works on mobile.
- Dropdown menus that open dialogs are non-modal, so the page doesn't stay unclickable afterwards.
- Known Base UI difference: checkbox menu items stay open on click.

## Mobile first

This is mainly used on phones while scoring a match:
- Tap targets of at least 40px. Check every layout at narrow widths.
- Avoid hover-only affordances.
- Don't let content shift when data loads or hints appear.

## Verify

`npm run typecheck`. For visual checks, see the safety rules in CLAUDE.md: use public pages or `?u=` share links against the user's running dev server, and don't start a second dev server.
