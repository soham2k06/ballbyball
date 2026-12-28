import { oversStr, type InningsState, type MatchState } from "@/lib/scoring";
import type { PlayerPerformance } from "@/types";

import CapBadge from "@/components/cap-badge";

import { isNotOut } from "@/features/match/stats/performance";
import { PlayerName } from "@/features/players/profile/player-profile";

import SectionCard from "./section-card";

const TOP = 3;

const topBatters = (players: PlayerPerformance[], team: string) =>
  players
    .filter((p) => p.team === team && (p.ballsFaced || p.runsScored))
    .sort((a, b) => b.runsScored - a.runsScored || a.ballsFaced - b.ballsFaced)
    .slice(0, TOP);

const topBowlers = (players: PlayerPerformance[], team: string) =>
  players
    .filter((p) => p.team === team && p.ballsBowled)
    .sort(
      (a, b) =>
        b.wicketsTaken - a.wicketsTaken ||
        a.runConceded / a.ballsBowled - b.runConceded / b.ballsBowled,
    )
    .slice(0, TOP);

function Column({
  title,
  rows,
}: {
  title: string;
  rows: { id: string; name: string; main: string; sub: string }[];
}) {
  return (
    <div className="min-w-0 py-2">
      <h3 className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      <ul>
        {rows.map((r) => (
          <li
            key={r.id}
            className="relative flex items-baseline justify-between gap-2 px-3 py-1.5 text-sm"
          >
            <span className="flex min-w-0 items-center gap-1">
              <PlayerName id={r.id} name={r.name} fill className="truncate" />
              <CapBadge playerId={r.id} />
            </span>
            <span className="shrink-0 tabular-nums">
              <span className="font-semibold">{r.main}</span>{" "}
              <span className="text-xs text-muted-foreground">({r.sub})</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One innings at a glance: its best batters against its best bowlers. */
function InningsSummary({
  innings: inn,
  performances,
  state,
}: {
  innings: InningsState;
  performances: PlayerPerformance[];
  state: MatchState;
}) {
  return (
    <SectionCard
      title={inn.battingTeam.name}
      aside={
        inn.balls.length > 0 && (
          <>
            <span className="font-bold">
              {inn.runs}/{inn.wickets}
            </span>{" "}
            <span className="text-xs text-muted-foreground">
              ({oversStr(inn.legalBalls)} ov)
            </span>
          </>
        )
      }
    >
      {inn.balls.length ? (
        <div className="grid grid-cols-2 divide-x">
          <Column
            title="Batting"
            rows={topBatters(performances, inn.battingTeam.name).map((p) => ({
              id: p.playerId,
              name: p.name,
              main: `${p.runsScored}${isNotOut(state, p.playerId) ? "*" : ""}`,
              sub: String(p.ballsFaced),
            }))}
          />
          <Column
            title="Bowling"
            rows={topBowlers(performances, inn.bowlingTeam.name).map((p) => ({
              id: p.playerId,
              name: p.name,
              main: `${p.runConceded}/${p.wicketsTaken}`,
              sub: oversStr(p.ballsBowled),
            }))}
          />
        </div>
      ) : (
        <p className="px-3 py-6 text-center text-sm text-muted-foreground">
          Yet to bat
        </p>
      )}
    </SectionCard>
  );
}

export default InningsSummary;
