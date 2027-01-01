import { useEffect, useMemo } from "react";

import { Link } from "@tanstack/react-router";

import { ArrowLeftRight, Users } from "lucide-react";
import { parseAsString, useQueryStates } from "nuqs";

import { usePlayerMatches } from "@/api-hooks/use-player-matches";
import { usePlayerStats } from "@/api-hooks/use-player-stats";
import { useRecords } from "@/api-hooks/use-records";
import { track } from "@/lib/analytics";
import type { HistoryFilter } from "@/lib/history";
import { usePlayers } from "@/lib/hooks";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import { rivalLines } from "@/lib/scoring";
import { calcBestPerformance, cn, getMVP, round } from "@/lib/utils";
import type { PlayerMatches, PlayerStats } from "@/types";

import { ListEmpty } from "@/components/list-page";
import { Button } from "@/components/ui/button";

import {
  betterSide,
  CompareNames,
  CompareRows,
  type CompareRow,
} from "@/features/match/details/compare-rows";
import { PAIR } from "@/features/match/details/layout";
import SectionCard from "@/features/match/details/section-card";

import {
  bestFigures,
  bestFiguresOvers,
  bestScore,
  bestScoreBalls,
  winRate,
} from "@/features/players/profile/numbers";
import { Blank } from "@/features/players/profile/stat-blocks";

import PlayerPicker from "./player-picker";

interface Side {
  data: PlayerStats;
  matches: PlayerMatches[];
}

const ratio = (a: number, b: number, times = 1) =>
  b ? round((a / b) * times) : null;

type RowOf = [
  label: string,
  value: (s: Side) => number | null,
  options?: { low?: boolean; text?: (s: Side) => string },
];

const percent = (value: (s: Side) => number | null) => ({
  text: (s: Side) => (value(s) === null ? "–" : `${value(s)}%`),
});
const winPercent = (s: Side) => winRate(s.matches).percent;
const dotPercent = ({ data: { bowling: b } }: Side) =>
  b.balls ? round((b.dotBalls / b.balls) * 100, 0) : null;

const SECTIONS: { title: string; rows: RowOf[] }[] = [
  {
    title: "Overall",
    rows: [
      ["Win rate", winPercent, percent(winPercent)],
      ["Player of the match", (s) => s.data.potm],
      ["Catches", (s) => s.data.fielding.catches],
    ],
  },
  {
    title: "Batting",
    rows: [
      ["Runs", (s) => s.data.batting.runs],
      ["Average", ({ data: { batting: b } }) => ratio(b.runs, b.wickets)],
      [
        "Strike rate",
        ({ data: { batting: b } }) => ratio(b.runs, b.balls, 100),
      ],
      [
        "Best score",
        ({ data: { batting: b } }) => (b.balls ? b.highestScore.runs : null),
        { text: ({ data }) => `${bestScore(data)} ${bestScoreBalls(data)}` },
      ],
      ["Fours", (s) => s.data.batting.fours],
      ["Sixes", (s) => s.data.batting.sixes],
      [
        "Fifties and hundreds",
        (s) => s.data.batting.fifties + s.data.batting.centuries,
      ],
    ],
  },
  {
    title: "Bowling",
    rows: [
      ["Wickets", (s) => s.data.bowling.wickets],
      [
        "Economy",
        ({ data: { bowling: b } }) => ratio(b.runs, b.balls, 6),
        { low: true },
      ],
      [
        "Average",
        ({ data: { bowling: b } }) => ratio(b.runs, b.wickets),
        { low: true },
      ],
      [
        "Best figures",
        ({ data: { bowling: b } }) =>
          // Fewer runs settles equal wickets.
          b.balls ? b.bestSpell.wickets - b.bestSpell.runs / 1000 : null,
        {
          text: ({ data }) => `${bestFigures(data)} ${bestFiguresOvers(data)}`,
        },
      ],
      ["Dot balls", dotPercent, percent(dotPercent)],
      ["Maidens", (s) => s.data.bowling.maidens],
    ],
  },
];

function useSide(id: string | null, filter: HistoryFilter): { side: Side | null; error: boolean } {
  const { data, error } = usePlayerStats(id ?? undefined, filter);
  const { data: matches } = usePlayerMatches(id ?? undefined, filter);
  return { side: data && matches ? { data, matches } : null, error: !!error };
}

const NAMES_LOADING = "Player name";

/** What happens when one bowls to the other. */
function HeadToHead({
  a,
  b,
  names,
  filter,
}: {
  a: string;
  b: string;
  names: [string, string];
  filter: HistoryFilter;
}) {
  const { records } = useRecords(filter);
  const duel = (batter: string, bowler: string) =>
    rivalLines(
      batter,
      records?.find((r) => r.id === batter)?.batBalls ?? [],
      [],
    ).bowlers.find((l) => l.id === bowler);
  const duels = [
    { id: a, batter: names[0], bowler: names[1], line: duel(a, b) },
    { id: b, batter: names[1], bowler: names[0], line: duel(b, a) },
  ];
  return (
    <SectionCard title="Against each other">
      <ul className="divide-y">
        {duels.map(({ id, batter, bowler, line }) => (
          <li
            key={id}
            className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
          >
            <div className="min-w-0">
              <p className="truncate font-medium">
                {batter || <Blank>{NAMES_LOADING}</Blank>}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                facing {bowler}
              </p>
            </div>
            <div className="shrink-0 text-right tabular-nums">
              <p className="font-bold">
                {!records ? (
                  <Blank>00 off 00</Blank>
                ) : line ? (
                  `${line.runs} off ${line.balls}`
                ) : (
                  "–"
                )}
              </p>
              <p className="text-xs text-muted-foreground">
                {!records ? (
                  <Blank>Out 0× · SR 000</Blank>
                ) : line ? (
                  `Out ${line.wickets}× · SR ${round(line.strikeRate, 0)}`
                ) : (
                  "Never faced"
                )}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

/** Two players side by side, over the matches the filter covers. Both are in the URL once picked, so a comparison can be shared. */
function Compare({ filter }: { filter: HistoryFilter }) {
  const [picked, setPicked] = useQueryStates({
    a: parseAsString,
    b: parseAsString,
  });
  const userRef = useUserRef();
  const { players } = usePlayers();
  const { records, isLoading } = useRecords(filter);
  // Opens on the two best players, rather than on nobody.
  const [best, next] = useMemo(
    () => calcBestPerformance({ playersPerformance: getMVP(records ?? []) }).filter((p) => p.matchesPlayed > 0),
    [records],
  );
  const untouched = !picked.a && !picked.b && !!next;
  const a = untouched ? best.playerId : picked.a;
  const b = untouched ? next.playerId : picked.b;
  useEffect(() => {
    if (picked.a && picked.b) track("players_compared");
  }, [picked.a, picked.b]);
  const first = useSide(a, filter);
  const second = useSide(b, filter);
  const nameOf = (id: string | null) =>
    players.find((p) => p.id === id)?.name ?? "";
  const names: [string, string] = [
    first.side?.data.name ?? nameOf(a),
    second.side?.data.name ?? nameOf(b),
  ];
  const failed = first.error || second.error;
  const sides =
    first.side && second.side ? ([first.side, second.side] as const) : null;

  // Without both players the rows are still there, blank, so the page keeps its height.
  const sections = SECTIONS.map(({ title, rows }) => ({
    title,
    rows: rows.map(([label, value, options]): CompareRow => ({
      label,
      low: options?.low,
      values: sides ? [value(sides[0]), value(sides[1])] : [null, null],
      text: sides
        ? options?.text && [options.text(sides[0]), options.text(sides[1])]
        : [<Blank key="a" />, <Blank key="b" />],
    })),
  }));
  const ahead = ([0, 1] as const).map(
    (side) =>
      sections.flatMap((s) => s.rows).filter((r) => betterSide(r) === side)
        .length,
  );

  const card = ({ title, rows }: (typeof sections)[number]) => (
    <SectionCard key={title} title={title}>
      <CompareNames
        names={[
          names[0] || <Blank key="a">{NAMES_LOADING}</Blank>,
          names[1] || <Blank key="b">{NAMES_LOADING}</Blank>,
        ]}
      />
      <CompareRows rows={rows} />
    </SectionCard>
  );
  const [overall, batting, bowling] = sections;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1">
        <PlayerPicker
          label="First player"
          color="blue"
          players={players.filter((p) => p.id !== b)}
          picked={a}
          onPick={(id) => setPicked({ a: id, b })}
        />
        <Button
          variant="ghost"
          size="icon"
          disabled={!a && !b}
          onClick={() => setPicked({ a: b, b: a })}
          aria-label="Swap players"
        >
          <ArrowLeftRight className="size-4" />
        </Button>
        <PlayerPicker
          label="Second player"
          color="amber"
          players={players.filter((p) => p.id !== a)}
          picked={b}
          onPick={(id) => setPicked({ a, b: id })}
        />
      </div>

      {(!a || !b) && !isLoading ? (
        <ListEmpty
          icon={Users}
          title={a || b ? "Pick one more player" : "Pick two players"}
          description="See who's ahead on batting and bowling, and how they've done against each other."
        />
      ) : failed ? (
        <ListEmpty
          icon={Users}
          title="Couldn't compare these players"
          description="One of them may have been deleted. Try picking them again."
        />
      ) : (
        <div className="space-y-3" aria-busy={!sides}>
          <section className="bleed surface grid grid-cols-2 px-4 py-3 text-center tabular-nums">
            {([0, 1] as const).map((i) => {
              const id = i ? b : a;
              const n = sides?.[i].data.distinctMatches;
              return (
                <div key={i} className="min-w-0">
                  <p className={cn("text-4xl font-black", i ? "text-amber-600 dark:text-amber-400" : "text-primary")}>
                    {sides ? ahead[i] : <Blank>0</Blank>}
                  </p>
                  <p className="text-sm font-semibold">{ahead[i] === 1 ? "stat ahead" : "stats ahead"}</p>
                  {id ? (
                    <Link
                      to="/players/$playerId"
                      params={{ playerId: id }}
                      search={{ user: userRef ?? undefined }}
                      className="inline-flex min-h-10 items-center text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    >
                      {sides ? `${n} ${n === 1 ? "match" : "matches"} · Profile` : <Blank>00 matches · Profile</Blank>}
                    </Link>
                  ) : (
                    <p className="flex min-h-10 items-center justify-center text-xs">
                      <Blank>00 matches · Profile</Blank>
                    </p>
                  )}
                </div>
              );
            })}
          </section>
          <div className={PAIR}>
            <div className="space-y-3">
              {card(overall)}
              {card(batting)}
            </div>
            <div className="space-y-3">
              {card(bowling)}
              {a && b && <HeadToHead filter={filter} a={a} b={b} names={names} />}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Compare;
