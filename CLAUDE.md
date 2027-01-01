# Ballbyball

A cricket scoring web app: users score matches live, ball by ball, manage players and teams, and view stats, records, and rivalries. Mobile-first, and installable as a PWA.

## Stack

- **TanStack Start** (Vite 8 + Nitro) with React 19 and TypeScript. This is **not Next.js**. The app moved off Next in PR #92, so don't use `next/*` APIs, `app/` dirs, or `"use client"`.
- **MongoDB + Prisma 5** (`prisma/schema.prisma`). There are no SQL migrations: schema changes go out with `prisma db push`.
- **Better Auth** with Google sign-in, mapped onto the old Auth.js collections (`lib/auth/`).
- **TanStack Query** for server state, **TanStack Router** for file-based routes, **nuqs** for URL state.
- **Base UI** (`@base-ui/react`) primitives in `components/ui/`, styled shadcn-style. **Tailwind v3**.
- zod v4, react-hook-form, recharts, sonner, dnd-kit, and satori + resvg for the share images.
- Deployed on Vercel. Node 24.x (Nitro needs >= 22.22).

## Commands

```bash
npm run dev        # vite dev on :3000
npm run typecheck  # tsc --noEmit — run after every change
npm test           # vitest run (all **/*.test.ts)
npm run build      # vite build -> .output/
npx prisma generate
```

Run `npm run typecheck && npm test` before calling anything done.

## Layout

```
src/routes/            File-based routes (routeTree.gen.ts is generated, never edit it)
  _app/*.tsx           Signed-in pages (matches, teams, players, records, versus, guide)
  match/$matchId.tsx   The live scorer page
  api/**               REST endpoints (server.handlers GET/POST/PATCH/DELETE)
  app/api/$.ts         The iOS and Android apps' API, handled by lib/server/app-api
features/<area>/       Page-level UI per domain (match, matches, players, teams, records, versus)
components/            Shared app components; components/ui/ = Base UI primitives
api-hooks/use-*.ts     React Query hooks + query options that call /api/*
lib/scoring/           PURE cricket engine: types, rules, replay, stats, career, milestones (well tested)
lib/sync/              Local-first match sync (localStorage + ordered idempotent ops)
lib/server/            Server-only helpers: auth, http errors, match loading, records, share cards
lib/history/           Records, profiles and head-to-heads, worked out in the browser from one GET /api/history
lib/validation/        zod schemas shared by client and server
lib/auth/              Better Auth server/client, session, route guards
lib/query-keys.ts      All React Query keys
types/index.ts         Shared app types
scripts/               One-off DB scripts (migrations, backfills) + scripts/e2e
.migration/            Notes from the Radix -> Base UI migration
```

Import alias: `@/` points to the repo root (for example `@/lib/scoring`, `@/features/teams/list`).

## Core concepts

- **Ball log is the source of truth.** A match is `BallEvent[]` (ordered by `seq`) plus a `lineup`. Every derived value (score, innings, result, stats) comes from `replay()` in `lib/scoring/engine.ts`. Scorer actions are pure functions (`addBall`, `undo`, `retire`, `swapStrike`, ...), and undo means dropping the last entry. Never compute a score transition in a component.
- **Cricket rules live in `lib/scoring/rules.ts`** (`isLegal`, `teamRuns`, `batsmanRuns`, `WICKET_META`, ...). `RETIRED_HURT` is a log entry, not a wicket and not a delivery. Leg byes are deliberately unsupported.
- **Sync** (`lib/sync/match-sync.ts` -> `POST /api/matches/$id/sync`): writes go to localStorage first, then to the server one op at a time with `revision` compare-and-swap and an `opId` for idempotency. A 409 response means a conflict.
- **Share links:** `?u=<User.code>` in the URL is `search.user` in code (the mapping is in `src/router.tsx`), and API calls send `?user=`. Server reads go through `getOwnerId(req)` (`lib/server/user-ref.ts`), which falls back to the signed-in user. **Writes use `getWriteAccess(req)`** (`lib/server/write-access.ts`): it returns `ownerId` (store rows under it) and `actorId` (who's signed in), and allows a `?user=` ref only for its owner or a collaborator. Players have a 3-char `Player.code` used in rivalry links (`?p=`, `?bat=`, `?bowl=`).
- **Shared players:** one player can be on both teams' rosters (`Match.allowSharedPlayers`). Stats count them **per side**: one match = 2 played. Use `sharedPlayerIds()` from `lib/scoring/shared.ts`.
- **Collaborators:** an owner shares an invite link (`/invite/<token>`, `CollaboratorInvite`); anyone who signs in and joins becomes a `Collaborator` and can do everything on that profile. Their writes are stored under the owner, `Match.createdById`/`scoredById` record who did it. Client: `useCanEdit()` gates edit UI (not `!userRef`), data hooks default to the URL's `userRef`, and mutation hooks send it with `withOwner()`.
- **Cap period:** `User.capPeriod` (ALL, YEAR or MONTH, unset means ALL) is the owner's choice of which matches count, shown as "Stats period". Everything follows it (`currentFilter` in `lib/history`): caps, Records, Versus, team results, head-to-heads and records while scoring. Player profiles, personal bests and the team builder count every match. An old match shows the caps and records of the month or year it was played in. The default period isn't shown as a filter. It reaches the browser inside `/api/history`, and the apps through `/app/api/settings`.
- **The apps' API** (`/app/api/*`, `lib/server/app-api/`) serves the native apps in the `ballbyball-apps` repo from this database. Its answers must match that repo's Fastify backend, which replaces it later, so don't reshape them. It takes app sessions as bearer tokens, never cookies. `engine/` there is compiled Kotlin copied from that repo: never edit it. A change to the Prisma schema or to the sync rules has to work here too. Its tests need a local MongoDB (see `app-api.test.ts`) and are skipped without one.
- Players with match history can't be deleted, because deleting their balls would corrupt matches.
- Entity names are unique per user: `createOrUpdateWithUniqueName` adds "(1)", "(2)", and so on.

## Conventions

- Prettier with `prettier-plugin-tailwindcss` (double quotes, semicolons, trailing commas).
- Import groups, separated by a blank line: external packages -> `@/lib/*` -> `@/components/*` / `@/contexts/*` -> `@/features/*`.
- API route handlers: wrap the body in `try { ... } catch (err) { return errorResponse(err); }`. Throw `new HttpError(status, msg)` for expected failures. Validate bodies with a zod schema from `lib/validation/`.
- Comments explain *why*, as short JSDoc on exports. Keep the existing tone.
- **Tailwind v3 syntax:** Base UI state variants are written `data-[open]:`, `data-[starting-style]:`, `data-[ending-style]:`, never v4 shorthand.
- **Don't run `npx shadcn add`.** `components.json` is legacy `new-york` and would install Radix versions. Port components by hand to Base UI (see `.migration/`).
- Link styled as a button: `<Link className={buttonVariants(...)}>`, not `<Button render={<Link/>}>`.
- New Prisma fields should be **optional** (`Boolean?`) so prod needs no backfill. Mongo has no defaults on old documents.
- Commits use conventional, user-facing messages: `feat: show partnerships in the scorecard`, `fix: drag players only by the grip`. Work goes straight to `main`.

## Safety rules (read these)

- **`.env` `DATABASE_URL` may point at the PROD database** (`ballbyball`). The dev copy is `ballbyball-dev`. Check it before running any script, creating test data, or signing in locally. If it's prod, don't write.
- Even browsing the local server against prod can write: a logged-out click on a private nav link starts Google OAuth, which stores state in `verifications`, and `getSession` lazily writes a `User.code`. For UI checks use public pages (`/`, `/guide`, `/scorer`) or `?u=` share links.
- Never run `prisma db push`, migrations, or backfills against prod without the user's explicit go-ahead. Rollout order matters: backfill first, then `db push`, then deploy.
- Don't start a second dev server or run `npm run build` while the user's dev server is running: they share `node_modules/.vite`, and a second one breaks the running server with mixed React chunks and "Invalid hook call".
- `scripts/e2e/session.mts` refuses any DB other than `ballbyball-dev`. Keep guards like that in new scripts.

## Project skills

Task playbooks live in `.claude/skills/`:
- `add-api-feature`: endpoint + validation + React Query hook + UI wiring
- `scoring-engine`: changing cricket rules, stats, or records in `lib/scoring`
- `ui-components`: building UI with Base UI + Tailwind v3
- `db-schema-change`: Prisma schema changes, scripts, and safe prod rollout
