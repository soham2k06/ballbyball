---
name: add-api-feature
description: Add or change a REST endpoint in ballbyball end to end (TanStack Start server route, zod validation, React Query hook, query keys, UI wiring). Use when adding a new /api route, a new field returned by the API, or a new mutation for players, teams, or matches.
---

# Adding an API-backed feature

The flow is: `lib/validation/<entity>.ts` -> `src/routes/api/**` -> `api-hooks/use-<entity>.ts` -> `features/<area>/*`.

## 1. Validation schema (`lib/validation/<entity>.ts`)

zod v4. Export the schema and its inferred type so the client and server share it:

```ts
export const createThingSchema = z.object({ name: z.string().min(1) });
export type CreateThingSchema = z.infer<typeof createThingSchema>;
```

## 2. Server route (`src/routes/api/<entity>/index.ts` or `$id.ts`)

```ts
import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { errorResponse, HttpError } from "@/lib/server/http";
import { getOwnerId } from "@/lib/server/user-ref";
import { getWriteAccess } from "@/lib/server/write-access";

export const Route = createFileRoute("/api/things/")({
  server: {
    handlers: {
      GET: async ({ request: req }) => {
        try {
          const userId = await getOwnerId(req); // reads: share ref or signed-in user
          // ...
          return Response.json({ things });
        } catch (err) {
          return errorResponse(err);
        }
      },
      POST: async ({ request: req }) => {
        try {
          const { ownerId: userId } = await getWriteAccess(req); // writes: owner or collaborator
          const parsed = createThingSchema.safeParse(await req.json());
          if (!parsed.success) throw new HttpError(400, "Invalid input");
          // ...
          return Response.json({ ok: true }, { status: 201 });
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
```

Rules:
- Every query is scoped by `userId`. With `$id` routes, check ownership (`where: { id, userId }`) and throw `HttpError(404)` when nothing matches.
- Reads use `getOwnerId(req)` so `?user=` share links work. **Writes use `getWriteAccess(req)`**, which honours `?user=` only for the owner and their collaborators. Pass `ownerId` to `createOrUpdateWithUniqueName`, and check ids from the body with `assertOwned`.
- Unique names: `createOrUpdateWithUniqueName(name, prisma.team, id?)`.
- Anything that needs match results or stats should load matches with `loadMatchesWithBalls` (`lib/server/records.ts`) and use the replayed `result`/`setup`. Never recompute cricket logic in the route.
- `src/routeTree.gen.ts` regenerates when the dev server or build runs. Don't edit it by hand. If typecheck complains about a new route path, the generated tree is stale.
- For data a route *loader* needs (SSR), prefer a `createServerFn` in a `*.functions.ts` file (see `lib/server-data.functions.ts`).

## 3. Query key + hook

Add the key in `lib/query-keys.ts`, then follow `api-hooks/use-teams.ts`:
- Export `getXQueryOptions(params)` (so loaders can call `ensureQueryData`) and `useX(params)`.
- Pass `userRef` through as `?user=` on GET URLs.
- Use `placeholderData: keepPreviousData` for paginated or searchable lists, and return a stable empty array constant while loading.
- Mutations call `qc.invalidateQueries({ queryKey: queryKeys.<entity>.all() })` in `onSuccess`. Also invalidate any related keys, like player stats after a match change.

## 4. UI

- Page shells live in `src/routes/_app/<page>.tsx` (with `beforeLoad: requireSessionOrShare`). The real UI lives in `features/<area>/`.
- Forms: react-hook-form + `zodResolver(schema)` + `components/ui/form.tsx`.
- Feedback: `toast` from `sonner`. Use `LoadingButton` for submit buttons.
- Gate edit controls with `useCanEdit()` (read-only share link vs. owner or collaborator), not `!userRef`. Mutation hooks send the owner with `withOwner(url, useUserRef())`.

## 5. Verify

`npm run typecheck && npm test`. Don't hit the API against the local server unless `.env` points at `ballbyball-dev` (see CLAUDE.md safety rules).
