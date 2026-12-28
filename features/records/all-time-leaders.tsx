import { useState, type ReactNode } from "react";

import { Link } from "@tanstack/react-router";
import { ChevronRight, Crown } from "lucide-react";

import { useHighlights } from "@/api-hooks/use-highlights";
import { useRecords } from "@/api-hooks/use-records";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import {
  HIGHLIGHT_MAX,
  capHolders,
  careerBatting,
  careerBowling,
  careerFielding,
  economyMinBalls,
  economyRanking,
  strikerMinBalls,
  strikerRanking,
  type MatchRef,
  type ScoreRecord,
  type SpellRecord,
} from "@/lib/scoring";
import { calcBestPerformance, cn, getMVP, getOverStr, round } from "@/lib/utils";
import type { PlayerPerformance, RecordType } from "@/types";

import PointsGuide from "@/components/points-guide";
import { Skeleton } from "@/components/ui/skeleton";

import { RecordSheet } from "./record-sheet";
import { RecordsTable, type Column } from "./records-table";

interface Leader {
  key: string;
  label: string;
  tone: string;
  name: string;
  value: string;
  detail?: string;
  /** Sheet subtitle: what the leaderboard ranks, and who qualifies. */
  about: string;
  /** The full leaderboard for this stat. */
  board: ReactNode;
}

type Row = {
  r: RecordType;
  bat: ReturnType<typeof careerBatting>;
  bowl: ReturnType<typeof careerBowling>;
  field: ReturnType<typeof careerFielding>;
};

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "2-digit",
});
const dash = (n: number, digits = 1) => (n ? round(n, digits) : "-");
const spell = (s: { runs: number; wickets: number } | undefined) => (s ? `${s.runs}/${s.wickets}` : "-");

/** Columns the leaderboards pick from. */
const col = {
  m: {
    key: "m",
    label: "M",
    title: "matches",
    value: (x) => x.r.matchesPlayed,
  },
  inn: {
    key: "inn",
    label: "Inn",
    title: "times batted",
    value: (x) => x.bat.innings,
  },
  runs: { key: "runs", label: "Runs", value: (x) => x.bat.runs },
  bf: {
    key: "bf",
    label: "BF",
    title: "balls faced",
    value: (x) => x.bat.balls,
  },
  hs: {
    key: "hs",
    label: "HS",
    title: "highest score",
    value: (x) => (x.bat.highest.runs ? `${x.bat.highest.runs}${x.bat.highest.isNotout ? "*" : ""}` : "-"),
  },
  avg: {
    key: "avg",
    label: "Avg",
    title: "runs per time out",
    value: (x) => (x.bat.outs ? dash(x.bat.average) : "-"),
  },
  sr: {
    key: "sr",
    label: "SR",
    title: "runs per 100 balls",
    value: (x) => dash(x.bat.strikeRate, 0),
  },
  fours: { key: "4s", label: "4s", value: (x) => x.bat.fours },
  sixes: { key: "6s", label: "6s", value: (x) => x.bat.sixes },
  thirties: { key: "30", label: "30s", value: (x) => x.bat.thirties },
  fifties: { key: "50", label: "50s", value: (x) => x.bat.fifties },
  boundary: {
    key: "bdry",
    label: "Bdry %",
    title: "share of runs in fours and sixes",
    value: (x) => `${dash(x.bat.boundaryRate, 0)}%`,
  },
  overs: { key: "ov", label: "Overs", value: (x) => getOverStr(x.bowl.balls) },
  wkts: { key: "wkts", label: "Wkts", value: (x) => x.bowl.wickets },
  conceded: {
    key: "rc",
    label: "Runs",
    title: "runs conceded",
    value: (x) => x.bowl.runs,
  },
  econ: {
    key: "econ",
    label: "Econ",
    title: "runs per over",
    value: (x) => (x.bowl.balls ? x.bowl.economy.toFixed(2) : "-"),
  },
  best: {
    key: "best",
    label: "Best",
    title: "best bowling",
    value: (x) => spell(x.bowl.bestSpell),
  },
  bowlSr: {
    key: "bsr",
    label: "SR",
    title: "balls per wicket",
    value: (x) => (x.bowl.wickets ? dash(x.bowl.strikeRate) : "-"),
  },
  dots: { key: "dots", label: "Dots", value: (x) => x.bowl.dots },
  maidens: {
    key: "md",
    label: "Mdns",
    title: "maidens",
    value: (x) => x.bowl.maidens,
  },
  threes: {
    key: "3w",
    label: "3W",
    title: "3-wicket hauls",
    value: (x) => x.bowl.threeHauls,
  },
  fives: {
    key: "5w",
    label: "5W",
    title: "5-wicket hauls",
    value: (x) => x.bowl.fiveHauls,
  },
  catches: { key: "ct", label: "Catches", value: (x) => x.field.catches },
  runOuts: { key: "ro", label: "Run outs", value: (x) => x.field.runOuts },
  stumpings: { key: "st", label: "Stumpings", value: (x) => x.field.stumpings },
} satisfies Record<string, Column<Row>>;

/** A leaderboard inside a sheet: every row, no outer card. */
function Board<T>(props: {
  rows: T[];
  // eslint-disable-next-line no-unused-vars
  rowKey: (row: T, index: number) => string;
  // eslint-disable-next-line no-unused-vars
  name: (row: T) => string;
  primary: Column<T>;
  columns: Column<T>[];
}) {
  return <RecordsTable<T> {...props} isLoading={false} initialCount={Infinity} className="rounded-none border-0" />;
}

const playerBoard = (rows: Row[], primary: Column<Row>, columns: Column<Row>[]) => (
  <Board<Row> rows={rows} rowKey={(x) => x.r.id} name={(x) => x.r.name} primary={primary} columns={columns} />
);

function leaders(records: RecordType[]): Leader[] {
  const rows: Row[] = records.map((r) => ({
    r,
    bat: careerBatting(r.id, r.batBalls),
    bowl: careerBowling(r.id, r.bowlBalls),
    field: careerFielding(r.id, r.fieldBalls),
  }));
  const out: Leader[] = [];
  /** Adds the card when the ranking has a leader; `ranked` is already filtered and sorted. */
  const add = <T,>(
    ranked: T[],
    name: (x: T) => string,
    l: Omit<Leader, "name" | "value" | "detail">,
    card: (x: T) => Pick<Leader, "value" | "detail">,
  ) => {
    if (ranked.length) out.push({ ...l, name: name(ranked[0]), ...card(ranked[0]) });
  };
  const rowName = (x: Row) => x.r.name;
  const ranked = (keep: (x: Row) => boolean, cmp: (a: Row, b: Row) => number) => rows.filter(keep).sort(cmp);

  const mvp = calcBestPerformance({
    playersPerformance: getMVP(records),
  }).filter((p) => (p.points ?? 0) > 0);
  add(
    mvp,
    (p) => p.name,
    {
      key: "mvp",
      label: "MVP",
      tone: "text-amber-600 dark:text-amber-400",
      about: "Most valuable player points, all matches",
      board: (
        <>
          <div className="flex items-center justify-end gap-1 border-b px-4 py-1.5 text-xs text-muted-foreground">
            How points are counted
            <PointsGuide scope="career" />
          </div>
          <Board<PlayerPerformance>
            rows={mvp}
            rowKey={(p) => p.playerId}
            name={(p) => p.name}
            primary={{
              key: "pts",
              label: "Pts",
              value: (p) => Math.round(p.points ?? 0),
            }}
            columns={[
              {
                key: "m",
                label: "M",
                title: "matches",
                value: (p) => p.matchesPlayed,
              },
              {
                key: "potm",
                label: "POTM",
                title: "player of the match awards",
                value: (p) => p.potm ?? 0,
              },
              {
                key: "ppm",
                label: "Pts/M",
                title: "points per match",
                value: (p) => (p.matchesPlayed ? Math.round(p.points / p.matchesPlayed) : "-"),
              },
              { key: "runs", label: "Runs", value: (p) => p.runsScored },
              { key: "wkts", label: "Wkts", value: (p) => p.wicketsTaken },
              { key: "ct", label: "Catches", value: (p) => p.catches },
              {
                key: "won",
                label: "Won",
                title: "matches won",
                value: (p) => p.matchesWon,
              },
            ]}
          />
        </>
      ),
    },
    (p) => ({ value: `${p.points} pts` }),
  );

  // Ranked like the cap badges everywhere else; the holder wins an exact tie, so the card matches the cap.
  const caps = capHolders(records);
  const holder = (id: string | undefined) => (a: Row, b: Row) => Number(b.r.id === id) - Number(a.r.id === id);

  const runs = ranked(
    (x) => x.bat.runs > 0,
    (a, b) => b.bat.runs - a.bat.runs || b.bat.strikeRate - a.bat.strikeRate || holder(caps.orange?.id)(a, b),
  );
  add(
    runs,
    rowName,
    {
      key: "runs",
      label: "Orange cap",
      tone: "text-orange-600 dark:text-orange-400",
      about: "Most runs, all matches",
      board: playerBoard(runs, col.runs, [
        col.m,
        col.inn,
        col.hs,
        col.avg,
        col.sr,
        col.bf,
        col.fours,
        col.sixes,
        col.fifties,
      ]),
    },
    (x) => ({
      value: `${x.bat.runs} runs`,
      detail: `SR ${Math.round(x.bat.strikeRate)}`,
    }),
  );

  const wkts = ranked(
    (x) => x.bowl.wickets > 0,
    (a, b) => b.bowl.wickets - a.bowl.wickets || a.bowl.economy - b.bowl.economy || holder(caps.purple?.id)(a, b),
  );
  add(
    wkts,
    rowName,
    {
      key: "wkts",
      label: "Purple cap",
      tone: "text-purple-600 dark:text-purple-400",
      about: "Most wickets, all matches",
      board: playerBoard(wkts, col.wkts, [
        col.m,
        col.overs,
        col.conceded,
        col.econ,
        col.best,
        col.bowlSr,
        col.threes,
        col.fives,
      ]),
    },
    (x) => ({
      value: `${x.bowl.wickets} wickets`,
      detail: `Econ ${x.bowl.economy.toFixed(1)}`,
    }),
  );

  const hs = ranked(
    (x) => x.bat.highest.runs > 0,
    (a, b) => b.bat.highest.runs - a.bat.highest.runs || a.bat.highest.balls - b.bat.highest.balls,
  );
  add(
    hs,
    rowName,
    {
      key: "hs",
      label: "Highest score",
      tone: "text-primary",
      about: "Best innings, all matches. A player can feature more than once.",
      board: <BestScores />,
    },
    (x) => ({
      value: `${x.bat.highest.runs}${x.bat.highest.isNotout ? "*" : ""}`,
      detail: `${x.bat.highest.balls} balls`,
    }),
  );

  // Fastest scorers among batters who've faced enough balls (20+, and a quarter of the busiest batter's, to the nearest 5).
  const batters = rows.map((x) => ({
    ...x,
    runs: x.bat.runs,
    balls: x.bat.balls,
  }));
  const strikers = strikerRanking(batters);
  add(
    strikers,
    rowName,
    {
      key: "sr",
      label: "Super striker",
      tone: "text-primary",
      about: `Best strike rate, min ${strikerMinBalls(batters)} balls faced`,
      board: playerBoard(strikers, col.sr, [col.runs, col.bf, col.fours, col.sixes, col.boundary, col.avg, col.inn]),
    },
    (x) => ({
      value: `SR ${Math.round(x.bat.strikeRate)}`,
      detail: `${x.bat.balls} balls`,
    }),
  );

  const best = ranked(
    (x) => !!x.bowl.bestSpell && x.bowl.bestSpell.wickets > 0,
    (a, b) => b.bowl.bestSpell!.wickets - a.bowl.bestSpell!.wickets || a.bowl.bestSpell!.runs - b.bowl.bestSpell!.runs,
  );
  add(
    best,
    rowName,
    {
      key: "best",
      label: "Best bowling",
      tone: "text-primary",
      about: "Best figures in an innings, all matches. A player can feature more than once.",
      board: <BestSpells />,
    },
    (x) => ({
      value: spell(x.bowl.bestSpell),
      detail: `${getOverStr(x.bowl.bestSpell!.balls)} overs`,
    }),
  );

  const sixes = ranked(
    (x) => x.bat.sixes > 0,
    (a, b) => b.bat.sixes - a.bat.sixes,
  );
  add(
    sixes,
    rowName,
    {
      key: "6s",
      label: "Most sixes",
      tone: "text-primary",
      about: "Most sixes, all matches",
      board: playerBoard(sixes, col.sixes, [
        col.fours,
        col.runs,
        col.bf,
        col.sr,
        {
          key: "bp6",
          label: "Balls/6",
          title: "balls per six",
          value: (x) => dash(x.bat.balls / x.bat.sixes),
        },
        col.inn,
      ]),
    },
    (x) => ({ value: `${x.bat.sixes} sixes` }),
  );

  const fours = ranked(
    (x) => x.bat.fours > 0,
    (a, b) => b.bat.fours - a.bat.fours,
  );
  add(
    fours,
    rowName,
    {
      key: "4s",
      label: "Most fours",
      tone: "text-primary",
      about: "Most fours, all matches",
      board: playerBoard(fours, col.fours, [
        col.sixes,
        col.runs,
        col.bf,
        col.sr,
        {
          key: "bp4",
          label: "Balls/4",
          title: "balls per four",
          value: (x) => dash(x.bat.balls / x.bat.fours),
        },
        col.inn,
      ]),
    },
    (x) => ({ value: `${x.bat.fours} fours` }),
  );

  // Same qualifying idea as the super striker: 4+ overs, and a quarter of the busiest bowler's, in whole overs.
  const bowlers = rows.map((x) => ({
    ...x,
    runs: x.bowl.runs,
    balls: x.bowl.balls,
  }));
  const econ = economyRanking(bowlers);
  add(
    econ,
    rowName,
    {
      key: "econ",
      label: "Best economy",
      tone: "text-primary",
      about: `Fewest runs per over, min ${getOverStr(economyMinBalls(bowlers))} overs`,
      board: playerBoard(econ, col.econ, [col.overs, col.conceded, col.wkts, col.dots, col.maidens, col.best]),
    },
    (x) => ({
      value: `Econ ${x.bowl.economy.toFixed(2)}`,
      detail: `${getOverStr(x.bowl.balls)} overs`,
    }),
  );

  const dots = ranked(
    (x) => x.bowl.dots > 0,
    (a, b) => b.bowl.dots - a.bowl.dots,
  );
  add(
    dots,
    rowName,
    {
      key: "dots",
      label: "Most dot balls",
      tone: "text-primary",
      about: "Most dot balls bowled, all matches",
      board: playerBoard(dots, col.dots, [
        {
          key: "dotp",
          label: "Dot %",
          title: "share of balls bowled that were dots",
          value: (x) => (x.bowl.balls ? `${Math.round((x.bowl.dots / x.bowl.balls) * 100)}%` : "-"),
        },
        col.overs,
        col.maidens,
        col.wkts,
        col.econ,
      ]),
    },
    (x) => ({ value: `${x.bowl.dots} dots` }),
  );

  const catches = ranked(
    (x) => x.field.catches > 0,
    (a, b) => b.field.catches - a.field.catches,
  );
  add(
    catches,
    rowName,
    {
      key: "ct",
      label: "Most catches",
      tone: "text-primary",
      about: "Most catches, all matches",
      board: playerBoard(catches, col.catches, [col.runOuts, col.stumpings, col.m]),
    },
    (x) => ({ value: `${x.field.catches} catches` }),
  );

  return out;
}

/** The match a record came from, linked. */
function useMatchColumn<T extends MatchRef>(): Column<T> {
  const userRef = useUserRef();
  return {
    key: "match",
    label: "Match",
    value: (x) => (
      <Link
        to="/match/$matchId"
        params={{ matchId: x.matchId }}
        search={{ user: userRef ?? undefined }}
        className="inline-block max-w-40 truncate align-bottom text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
      >
        {x.matchName} · {dateFmt.format(new Date(x.date))}
      </Link>
    ),
  };
}

/** Innings-level boards come from the highlights API, loaded when their sheet opens. */
function useAllTimeHighlights() {
  return useHighlights({ matches: "all", date: null, full: true });
}

const SheetSkeleton = () => (
  <div className="space-y-2 p-4">
    {[...Array(8)].map((_, i) => (
      <Skeleton key={i} className="h-9 w-full" />
    ))}
  </div>
);

const CapNote = ({ n }: { n: number }) =>
  n >= HIGHLIGHT_MAX ? (
    <p className="px-3 pb-3 text-center text-xs text-muted-foreground">Showing the top {HIGHLIGHT_MAX}</p>
  ) : null;

/** Highest individual innings; the same player can appear several times. */
function BestScores() {
  const { data, isPending } = useAllTimeHighlights();
  const match = useMatchColumn<ScoreRecord>();
  if (isPending) return <SheetSkeleton />;
  const rows = data?.highestScores ?? [];
  return (
    <>
      <Board<ScoreRecord>
        rows={rows}
        rowKey={(s, i) => `${s.matchId}-${s.playerId}-${i}`}
        name={(s) => s.name}
        primary={{
          key: "runs",
          label: "Runs",
          value: (s) => `${s.runs}${s.isNotout ? "*" : ""}`,
        }}
        columns={[
          { key: "b", label: "Balls", value: (s) => s.balls },
          {
            key: "sr",
            label: "SR",
            title: "runs per 100 balls",
            value: (s) => (s.balls ? Math.round((s.runs / s.balls) * 100) : "-"),
          },
          { key: "4s", label: "4s", value: (s) => s.fours },
          { key: "6s", label: "6s", value: (s) => s.sixes },
          match,
        ]}
      />
      <CapNote n={rows.length} />
    </>
  );
}

/** Best bowling figures in an innings; the same player can appear several times. */
function BestSpells() {
  const { data, isPending } = useAllTimeHighlights();
  const match = useMatchColumn<SpellRecord>();
  if (isPending) return <SheetSkeleton />;
  const rows = data?.bestSpells ?? [];
  return (
    <>
      <Board<SpellRecord>
        rows={rows}
        rowKey={(s, i) => `${s.matchId}-${s.playerId}-${i}`}
        name={(s) => s.name}
        primary={{
          key: "fig",
          label: "Figures",
          value: (s) => `${s.runs}/${s.wickets}`,
        }}
        columns={[
          { key: "ov", label: "Overs", value: (s) => getOverStr(s.balls) },
          {
            key: "econ",
            label: "Econ",
            title: "runs per over",
            value: (s) => (s.balls ? ((s.runs / s.balls) * 6).toFixed(2) : "-"),
          },
          { key: "dots", label: "Dots", value: (s) => s.dots },
          {
            key: "md",
            label: "Mdns",
            title: "maidens",
            value: (s) => s.maidens,
          },
          match,
        ]}
      />
      <CapNote n={rows.length} />
    </>
  );
}

/** All-time leaders, independent of the records filters below. Each card opens its full leaderboard. */
function AllTimeLeaders() {
  const { records = [], isLoading: isFetching } = useRecords({
    matches: "all",
    date: null,
  });
  const list = leaders(records);
  // Kept after closing so the sheet can animate out with its content.
  const [viewing, setViewing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const current = list.find((l) => l.key === viewing);

  return (
    <section className="mb-5">
      <h2 className="mb-2 flex items-center gap-1.5 font-semibold">
        <Crown className="size-4 text-amber-500" /> All-time leaders
      </h2>
      {isFetching ? (
        <div className="-mx-4 flex gap-2 overflow-hidden px-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-[92px] w-36 shrink-0 rounded-xl" />
          ))}
        </div>
      ) : list.length ? (
        // Swipeable on phones, wraps into a grid on wider screens.
        <ul className="flex snap-x gap-2 overflow-x-auto px-4 pb-1 pt-0.5 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 lg:grid-cols-6 [&::-webkit-scrollbar]:hidden">
          {list.map((l) => (
            <li key={l.key} className="w-36 shrink-0 snap-start sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  setViewing(l.key);
                  setOpen(true);
                }}
                className="group block w-full rounded-xl border bg-card px-3 py-2.5 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted"
              >
                <p
                  className={cn(
                    "flex items-center justify-between gap-1 text-[11px] font-bold uppercase tracking-wide",
                    l.tone,
                  )}
                >
                  <span className="truncate">{l.label}</span>
                  <ChevronRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </p>
                <p className="mt-1 truncate font-semibold">{l.name}</p>
                <p className="truncate text-sm tabular-nums">
                  <span className="font-bold">{l.value}</span>
                  {l.detail && <span className="text-xs text-muted-foreground"> · {l.detail}</span>}
                </p>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed py-4 text-center text-sm text-muted-foreground">No matches yet</p>
      )}

      <RecordSheet open={open && !!current} onOpenChange={setOpen} title={current?.label} description={current?.about}>
        {current?.board}
      </RecordSheet>
    </section>
  );
}

export default AllTimeLeaders;
