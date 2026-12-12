import { cn } from "@/lib/utils";

import { BATTING_COLS, BattingHead, PLAYER_ROW, ROW } from "@/features/match/player-scores/batsman";
import { BowlingHead } from "@/features/match/player-scores/bowler";
import ScoreButtonsSkeleton from "@/features/match/score-buttons/skeleton";

import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import { INNINGS_PILL, OVER_ROW, SCORE_BLOCK, SCORE_ROW, Stat, TEAM_ROW } from "./score-display";

/**
 * Stand-in for text: invisible copy of the text in the real typography, so the
 * box has exactly the real line height, with a pulsing block on top.
 */
function Text({ className, children }: { className?: string; children: string }) {
  return (
    <span className={cn("block w-fit animate-pulse rounded bg-primary/10 text-transparent", className)}>
      {children}
    </span>
  );
}

function ScoreBlockSkeleton({ team }: { team: boolean }) {
  return (
    <section className={SCORE_BLOCK}>
      {team && (
        <div className={TEAM_ROW}>
          <Text className="text-sm font-semibold">Team name here</Text>
          <span className={cn(INNINGS_PILL, "animate-pulse text-transparent")}>1st innings</span>
        </div>
      )}
      <div className={SCORE_ROW}>
        <Text className="text-5xl font-bold leading-none tracking-tight">000/0</Text>
        <dl className="flex shrink-0 gap-5 text-right">
          <Stat label="Overs">
            <Text className="ml-auto">0.0/0</Text>
          </Stat>
          <Stat label="CRR">
            <Text className="ml-auto">00.00</Text>
          </Stat>
        </dl>
      </div>
      <div className={OVER_ROW}>
        <div className="flex items-center gap-2">
          <div className="flex flex-1 gap-1">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="size-8 rounded-full" />
            ))}
          </div>
          <span className="text-right text-xs leading-tight text-muted-foreground">
            <Text className="ml-auto font-semibold">00</Text>
            this over
          </span>
        </div>
      </div>
    </section>
  );
}

function PlayerRowSkeleton({ name }: { name: string }) {
  return (
    <div className={cn(ROW, PLAYER_ROW)}>
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="size-1.5 shrink-0" />
        <Text>{name}</Text>
      </span>
      {BATTING_COLS.map((c, i) => (
        <Text key={c} className="ml-auto">
          {i === BATTING_COLS.length - 1 ? "0000" : "00"}
        </Text>
      ))}
    </div>
  );
}

/**
 * Loading state that mirrors the scorer screen piece for piece (it reuses the
 * real layout classes and static labels), so nothing jumps when the match
 * arrives. `instant` matches the instant scorer.
 */
function ScorerSkeleton({ instant }: { instant?: boolean }) {
  return (
    <Card
      aria-busy
      aria-label="Loading scorer"
      className="flex flex-col gap-2 max-sm:w-full max-sm:border-0 max-sm:bg-transparent max-sm:shadow-none sm:w-[26rem] sm:p-4"
    >
      <header className="flex h-9 items-center justify-between gap-2">
        {instant ? (
          <Skeleton className="h-9 w-28 rounded-md" />
        ) : (
          <Text className="ml-2 text-sm">Loading…</Text>
        )}
        <div className="flex gap-2">
          <Skeleton className="h-9 w-[4.5rem] rounded-md" />
          <Skeleton className="size-9 rounded-md" />
        </div>
      </header>

      <ScoreBlockSkeleton team={!instant} />

      {instant ? (
        <div className="flex h-[46px] items-center justify-between rounded-xl border bg-card px-3 text-sm">
          <Text>Extras 0</Text>
          <div className="flex gap-4">
            <Text>Run rate</Text>
            <Text>Overs</Text>
          </div>
        </div>
      ) : (
        <div className="divide-y rounded-2xl border bg-card">
          <div className="py-1.5">
            <BattingHead />
            <PlayerRowSkeleton name="Batter name" />
            <PlayerRowSkeleton name="Batter" />
            <p className="px-3 pt-1 text-xs">
              <Text>Partnership 00 (00)</Text>
            </p>
          </div>
          <div className="py-1.5">
            <BowlingHead />
            <PlayerRowSkeleton name="Bowler name" />
          </div>
        </div>
      )}

      <ScoreButtonsSkeleton />

      {!instant && (
        <div className="grid grid-cols-2 gap-2">
          <Skeleton className="h-10 rounded-xl" />
          <Skeleton className="h-10 rounded-xl" />
        </div>
      )}
    </Card>
  );
}

export default ScorerSkeleton;
