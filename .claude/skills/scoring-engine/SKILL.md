---
name: scoring-engine
description: Change cricket scoring logic, stats, records, milestones, caps, MVP, or win probability in ballbyball's pure engine (lib/scoring). Use when a task touches how runs, wickets, overs, extras, innings, results, player/career stats, or rivalries are computed.
---

# Working on the scoring engine (`lib/scoring/`)

The engine is **pure and framework-free**: no React, no Prisma, no fetch. It runs on the client, the server, in scripts, and in tests. Keep it that way.

## Map

| File | Holds |
|---|---|
| `types.ts` | `Ball`, `BallInput`, `Lineup`, `MatchSetup`, `TeamSetup`, `WicketKind`, `Extra` |
| `rules.ts` | Per-ball credit rules: `isDelivery`, `isLegal`, `teamRuns`, `batsmanRuns`, `isFacedByBatsman`, `WICKET_META` |
| `engine.ts` | `replay(setup, balls)` -> `MatchState`; actions `addBall`, `undo`, `retire`, `swapStrike`, `selectBatsmen`, `selectBowler`, `setBatsmen`; throws `ScoringError` |
| `stats.ts` | Innings totals, batting/bowling/fielding lines, overs, maidens, hat-tricks, fall of wickets |
| `career.ts` | Cross-match player stats |
| `shared.ts` | `sharedPlayerIds()` for players on both teams |
| `rivalry.ts`, `milestones.ts`, `caps.ts`, `win-probability.ts`, `format.ts` | What the names say |
| `legacy.ts` | Frozen old-format logic, used only by the migration and its verification. Don't "fix" it. |

Everything is re-exported from `lib/scoring/index.ts`. Import from `@/lib/scoring`.

## Rules that are easy to get wrong

- `runs` on a ball excludes the 1-run wide/no-ball penalty. `teamRuns` adds it.
- Wides aren't faced by the batsman. No-balls are faced, and the batsman gets the runs off the bat.
- `RETIRED_HURT` is **not a wicket and not a delivery**: it doesn't count toward overs or team wickets, and the batter can come back.
- Bowler credit comes from `WICKET_META[kind].creditedToBowler` (run outs don't count).
- All out = `playerIds.length - 1` wickets, or `playerIds.length` when `allowSinglePlayer`.
- Leg byes are intentionally unsupported.
- **Shared players count per side.** A player on both teams gets 2 matches played and stats per innings, but player of the match only once. Any new stat that aggregates across a match must handle this the same way (see `shared.test.ts`, `career.ts`).

## Where results flow

- The scorer UI (`lib/hooks/use-scorer.ts`) calls the engine actions and pushes the new ball log through `MatchSync`.
- The server's `/api/matches/$id/sync` re-runs `replay()` to validate the log and derive `curTeam` and `hasEnded`.
- Records, team W/L, and player stats load matches via `lib/server/records.ts` (`loadMatchesWithBalls`, which replays each match).

So changing a rule changes every historical match's displayed stats. Make sure that's intended.

## Workflow

1. Write or extend the test first, in the matching `*.test.ts` next to the file. Tests build tiny setups (`team("a", 4)`, `setupOf({...})`) and feed `BallInput`s through the actions. Copy that style.
2. Implement in the pure module. Keep component code a thin caller.
3. `npm test` (all of vitest) and `npm run typecheck`.
4. If the change alters how *stored* balls are interpreted, flag it to the user: historical stats will shift. A data migration may be needed (see the `db-schema-change` skill).
