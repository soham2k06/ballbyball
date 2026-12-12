---
name: db-schema-change
description: Change ballbyball's Prisma/MongoDB schema, write data scripts (backfills, migrations), or plan a production rollout. Use when editing prisma/schema.prisma, adding fields or indexes, writing anything in scripts/, or touching data in the database.
---

# Schema changes and database scripts

MongoDB + Prisma 5. There are **no migration files**: the schema is applied with `prisma db push`, and existing documents are never rewritten automatically.

## Before anything: which database?

```bash
grep DATABASE_URL .env   # path segment = DB name
```

- `ballbyball-dev` is a safe copy of prod data.
- `ballbyball` is **PROD**. Don't write, create sessions, run scripts with `--apply`/`--write`, or `db push` without the user's explicit go-ahead in this conversation.

Never print the full connection string. It contains credentials.

## Designing the change

- **Make new fields optional** (`Boolean?`, `String?`). Old documents won't have them, and an optional field means no backfill and often no `db push` at all (see `Match.allowSharedPlayers`). Treat `null`/missing as the default in code.
- `@unique` on a field that old documents lack fails on push, because Mongo's unique index rejects duplicates of missing values. Backfill first. `User.code` went through exactly this.
- Embedded objects use `type X { ... }` (for example `Lineup`, `Wicket`).
- Every app model carries `userId`. Index the fields you query by.
- After editing the schema: `npx prisma generate` (`postinstall` also runs it), then `npm run typecheck`.

## Data scripts (`scripts/`)

Follow `scripts/migrate-ball-events.ts` and `scripts/backfill-codes.ts`:
- Run with `npx tsx --env-file=.env scripts/<name>.ts`.
- **Dry run by default.** Writing needs a flag (`--apply` / `--write`), and prod additionally needs `--prod`, or a hard refusal like `scripts/e2e/session.mts` has.
- Make scripts idempotent (skip what's already done), and verify after writing.
- Take a backup or snapshot before destructive changes.

## Prod rollout order

The user runs or approves each step:
1. Backfill script against prod (if needed).
2. `npx prisma db push` against prod (if indexes or required fields changed).
3. Deploy the code (push to `main` -> Vercel).

Deploying code that expects a field before the backfill breaks prod. When finishing a schema task, write the exact rollout commands for the user instead of running them.

## Local dev gotchas

- Signing in locally or loading pages while logged in can write to whatever DB `.env` points at (OAuth `verifications`, lazy `User.code`).
- e2e helpers in `scripts/e2e/` need `BETTER_AUTH_SECRET` to match the server and only run against `ballbyball-dev`.
