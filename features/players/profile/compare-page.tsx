import { useEffect } from "react";

import { Link } from "@tanstack/react-router";

import { Users } from "lucide-react";
import { parseAsString, useQueryStates } from "nuqs";

import { usePlayerMatches } from "@/api-hooks/use-player-matches";
import { usePlayerStats } from "@/api-hooks/use-player-stats";
import { useRecords } from "@/api-hooks/use-records";
import { track } from "@/lib/analytics";
import { usePlayers } from "@/lib/hooks";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import { rivalLines } from "@/lib/scoring";
import { cn, round } from "@/lib/utils";
import type { PlayerMatches, PlayerStats } from "@/types";

import { Initials, ListEmpty } from "@/components/list-page";
import { Select } from "@/components/ui/select";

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
} from "./numbers";
import { Blank } from "./stat-blocks";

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

function useSide(id: string | null): { side: Side | null; error: boolean } {
  const { data, error } = usePlayerStats(id ?? undefined);
  const { data: matches } = usePlayerMatches(id ?? undefined);
  return { side: data && matches ? { data, matches } : null, error: !!error };
}

const NAMES_LOADING = "Player name";

/** What happens when one bowls to the other. */
function HeadToHead({
  a,
  b,
  names,
}: {
  a: string;
  b: string;
  names: [string, string];
}) {
  const { records } = useRecords({ matches: "all", date: null });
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
    <SectionCard title="Head to head">
      <ul className="divide-y">
        {duels.map(({ id, batter, bowler, line }) => (
          <li
            key={id}
            className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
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

const TINT = [
  "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  "bg-amber-500/15 text-amber-700 dark:text-amber-400",
];

/** One player at the top: pick them here, tap their initials for the full profile. */
function Contender({
  index,
  id,
  name,
  side,
  options,
  onPick,
}: {
  index: 0 | 1;
  id: string | null;
  name: string;
  side: Side | null;
  options: { id: string; name: string }[];
  onPick: (id: string | null) => void;
}) {
  const userRef = useUserRef();
  const initials = (
    <Initials
      name={name || "?"}
      className={cn("size-14 text-lg sm:size-16 sm:text-xl", TINT[index])}
    />
  );
  const n = side?.data.distinctMatches;
  return (
    <div className="flex min-w-0 flex-col items-center text-center">
      {id ? (
        <Link
          to="/players/$playerId"
          params={{ playerId: id }}
          search={{ user: userRef ?? undefined }}
          aria-label={`${name || "Player"}'s full profile`}
          className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {initials}
        </Link>
      ) : (
        initials
      )}
      <Select
        aria-label={index ? "Second player" : "First player"}
        className="mt-3 h-10 max-w-64 px-2 text-base font-semibold sm:text-sm"
        value={id ?? ""}
        onChange={(e) => onPick(e.target.value || null)}
      >
        <option value="">Choose player</option>
        {options.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </Select>
      {/* Keeps its line before there's anything to say. */}
      <p className="mt-2 h-4 w-full truncate text-xs text-muted-foreground">
        {side
          ? `${n} ${n === 1 ? "match" : "matches"}`
          : id && <Blank>00 matches</Blank>}
      </p>
    </div>
  );
}

/** Two players side by side. Both are in the URL, so a comparison can be shared. */
function ComparePage() {
  const [{ a, b }, setPicked] = useQueryStates({
    a: parseAsString,
    b: parseAsString,
  });
  const { players } = usePlayers();
  useEffect(() => {
    if (a && b) track("players_compared");
  }, [a, b]);
  const first = useSide(a);
  const second = useSide(b);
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
    <div className="mx-auto w-full max-w-5xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Compare players
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Career numbers, side by side.
        </p>
      </div>

      <section className="relative grid grid-cols-2 gap-3 rounded-xl border bg-card p-4 sm:gap-6 sm:p-6">
        <Contender
          index={0}
          id={a}
          name={names[0]}
          side={first.side}
          options={players.filter((p) => p.id !== b)}
          onPick={(id) => setPicked({ a: id })}
        />
        {/* Between the initials, so the pickers below get the full width. */}
        <div className="pointer-events-none absolute inset-x-0 top-4 flex h-14 flex-col items-center justify-center text-center sm:top-6 sm:h-16">
          {sides ? (
            <>
              <p className="text-2xl font-bold tabular-nums sm:text-3xl">
                {ahead[0]}
                <span className="px-1 font-normal text-muted-foreground">
                  –
                </span>
                {ahead[1]}
              </p>
              <p className="text-xs text-muted-foreground">stats ahead</p>
            </>
          ) : (
            <p className="text-lg font-semibold text-muted-foreground">vs</p>
          )}
        </div>
        <Contender
          index={1}
          id={b}
          name={names[1]}
          side={second.side}
          options={players.filter((p) => p.id !== a)}
          onPick={(id) => setPicked({ b: id })}
        />
      </section>

      {!a || !b ? (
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
        <div className={PAIR} aria-busy={!sides}>
          <div className="space-y-4">
            {card(overall)}
            {card(batting)}
          </div>
          <div className="space-y-4">
            {card(bowling)}
            <HeadToHead a={a} b={b} names={names} />
          </div>
        </div>
      )}
    </div>
  );
}

export default ComparePage;
