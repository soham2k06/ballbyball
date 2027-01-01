import { useMemo } from "react";

import { Link } from "@tanstack/react-router";

import { useUserRef } from "@/lib/hooks/use-user-ref";
import { rivalLines, type RivalLine } from "@/lib/scoring";
import { round } from "@/lib/utils";
import type { RecordType } from "@/types";

import { buttonVariants } from "@/components/ui/button";

import { PAIR } from "@/features/match/details/layout";

import RankedPlayers, { type RankedPlayer } from "./ranked-players";

// Most wickets, then fewest runs; most runs, then fewest balls.
const byWickets = (a: RivalLine, b: RivalLine) =>
  b.wickets - a.wickets || a.runs - b.runs;
const byRuns = (a: RivalLine, b: RivalLine) =>
  b.runs - a.runs || a.balls - b.balls;

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/** Everyone they have history with, best and worst, on both sides of the ball. */
function Rivals({
  playerId,
  records,
}: {
  playerId: string;
  records: RecordType[] | undefined;
}) {
  const userRef = useUserRef();
  const lists = useMemo(() => {
    if (!records) return null;
    const names = new Map(records.map((r) => [r.id, r.name]));
    const me = records.find((r) => r.id === playerId);
    const { bowlers, batters } = rivalLines(
      playerId,
      me?.batBalls ?? [],
      me?.bowlBalls ?? [],
    );

    const rank = (
      lines: RivalLine[],
      by: "wickets" | "runs",
      out: string,
    ): RankedPlayer[] =>
      lines
        .filter((l) => l[by] > 0)
        .sort(by === "wickets" ? byWickets : byRuns)
        .map((l) => {
          const sr = `SR ${round(l.strikeRate, 0)}`;
          const boundaries = l.boundaries
            ? plural(l.boundaries, "boundary", "boundaries")
            : null;
          const avg = l.wickets ? `avg ${round(l.runs / l.wickets, 1)}` : null;
          const runs = `${l.runs} off ${l.balls}`;
          return {
            id: l.id,
            name: names.get(l.id) ?? "Unknown",
            value:
              by === "wickets" ? `${out} ${l.wickets}×` : plural(l.runs, "run"),
            valueNote:
              by === "wickets" ? runs : `off ${plural(l.balls, "ball")}`,
            // One of these two: both together don't fit on a phone.
            detail: [
              sr,
              boundaries,
              by === "wickets"
                ? avg
                : l.wickets > 0 && `${out.toLowerCase()} ${l.wickets}×`,
            ]
              .filter(Boolean)
              .join(" · "),
          };
        });
    return {
      nemeses: rank(bowlers, "wickets", "Out"),
      favourites: rank(bowlers, "runs", "Out"),
      bunnies: rank(batters, "wickets", "Out"),
      toughest: rank(batters, "runs", "Out"),
    };
  }, [records, playerId]);

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="font-semibold">When batting</h2>
        <div className={PAIR}>
          <RankedPlayers
            title="Nemeses"
            subtitle="Bowlers who get them out the most"
            players={lists?.nemeses}
            empty="No bowler has got them out yet."
          />
          <RankedPlayers
            title="Favourite bowlers"
            subtitle="Bowlers they score the most off"
            players={lists?.favourites}
            empty="No runs off anyone yet."
          />
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="font-semibold">When bowling</h2>
        <div className={PAIR}>
          <RankedPlayers
            title="Bunnies"
            subtitle="Batters they get out the most"
            players={lists?.bunnies}
            empty="No wickets yet."
          />
          <RankedPlayers
            title="Toughest batters"
            subtitle="Batters who score the most off them"
            players={lists?.toughest}
            empty="No runs conceded yet."
          />
        </div>
      </section>
      <Link
        to="/versus"
        // All time, like the profile it comes from.
        search={{ user: userRef ?? undefined, tab: "compare", a: playerId, date: "all" }}
        className={buttonVariants({
          variant: "outline",
          className: "w-full sm:w-auto",
        })}
      >
        Compare with another player
      </Link>
    </div>
  );
}

export default Rivals;
