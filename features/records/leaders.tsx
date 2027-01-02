import { useState, type ReactNode } from "react";

import { Link } from "@tanstack/react-router";
import { Cap, ChevronRight } from "lucide-react";

import { useHighlights } from "@/api-hooks/use-highlights";
import type { HistoryFilter } from "@/lib/history";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import {
  HIGHLIGHT_MAX,
  economyMinBalls,
  economyRanking,
  strikerMinBalls,
  type MatchRef,
  type ScoreRecord,
  type SpellRecord,
} from "@/lib/scoring";
import { getOverStr } from "@/lib/utils";

import PointsGuide from "@/components/points-guide";
import { Skeleton } from "@/components/ui/skeleton";

import { bestScore, bestSpell, col, spellRank, type Row } from "./columns";
import { filterLabel } from "./period-filter";
import { RANKINGS } from "./rankings";
import { RecordSheet } from "./record-sheet";
import { RecordsTable, type Column } from "./records-table";

interface Leader {
  key: string;
  label: string;
  /** Only the two caps have a picture. */
  icon?: ReactNode;
  top: Row;
  value: string;
  detail?: string;
  /** What the leaderboard ranks, and who qualifies. */
  about: string;
  /** The full leaderboard for this stat. */
  board: ReactNode;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function leadersOf(rows: Row[], filter: HistoryFilter): Leader[] {
  const out: Leader[] = [];
  /** Adds the card when the ranking has a leader; `ranked` is already filtered and sorted. */
  const add = (
    ranked: Row[],
    leader: Omit<Leader, "top" | "value" | "detail" | "board">,
    card: (x: Row) => Pick<Leader, "value" | "detail">,
    board: Column<Row>[] | ReactNode,
  ) => {
    if (!ranked.length) return;
    out.push({
      ...leader,
      top: ranked[0],
      ...card(ranked[0]),
      board: Array.isArray(board) ? (
        <RecordsTable<Row> rows={ranked} rowKey={(x) => x.r.id} player={(x) => x.r} columns={board} />
      ) : (
        board
      ),
    });
  };
  const ranked = (keep: (x: Row) => boolean, compare: (a: Row, b: Row) => number) => rows.filter(keep).sort(compare);

  add(
    RANKINGS.mvp(rows),
    { key: "mvp", label: "Most valuable player", about: "Points for runs, wickets, catches and wins" },
    (x) => ({ value: `${x.mvp.points} pts` }),
    [col.pts, col.m, col.potm, col.perMatch, col.runs, col.wkts, col.thirties, col.fifties, col.hundreds, col.catches, col.won],
  );
  add(
    RANKINGS.orange(rows),
    { key: "runs", label: "Orange cap", icon: <Cap className="size-4 text-orange-500" strokeWidth={2.5} />, about: "Most runs" },
    (x) => ({ value: plural(x.bat.runs, "run"), detail: `SR ${Math.round(x.bat.strikeRate)}` }),
    [col.runs, col.m, col.inn, col.hs, col.avg, col.sr, col.bf, col.fours, col.sixes, col.thirties, col.fifties, col.hundreds],
  );
  add(
    RANKINGS.purple(rows),
    { key: "wkts", label: "Purple cap", icon: <Cap className="size-4 text-purple-500" strokeWidth={2.5} />, about: "Most wickets" },
    (x) => ({ value: plural(x.bowl.wickets, "wicket"), detail: `Econ ${x.bowl.economy.toFixed(1)}` }),
    [col.wkts, col.m, col.overs, col.conceded, col.econ, col.best, col.bowlSr, col.threes, col.fives],
  );
  add(
    ranked(
      (x) => x.bat.highest.runs > 0,
      (a, b) => b.bat.highest.runs - a.bat.highest.runs || a.bat.highest.balls - b.bat.highest.balls,
    ),
    { key: "hs", label: "Highest score", about: "Best innings. A player can feature more than once" },
    (x) => ({
      value: bestScore(x),
      detail: x.bat.highest.balls ? `SR ${Math.round((x.bat.highest.runs / x.bat.highest.balls) * 100)}` : undefined,
    }),
    <BestScores filter={filter} />,
  );

  // Fastest scorers among batters who've faced enough balls (20+, and a quarter of the busiest batter's, to the nearest 5).
  const batters = rows.map((x) => ({ balls: x.bat.balls }));
  add(
    RANKINGS.striker(rows),
    { key: "sr", label: "Super striker", about: `Best strike rate, at least ${strikerMinBalls(batters)} balls faced` },
    (x) => ({ value: `SR ${Math.round(x.bat.strikeRate)}`, detail: `${x.bat.balls} balls` }),
    [col.sr, col.runs, col.bf, col.fours, col.sixes, col.boundary, col.avg, col.inn, col.thirties, col.fifties, col.hundreds],
  );
  add(
    ranked(
      (x) => !!x.bowl.bestSpell?.wickets,
      (a, b) => spellRank(b.bowl.bestSpell!) - spellRank(a.bowl.bestSpell!),
    ),
    { key: "best", label: "Best bowling", about: "Best figures in an innings. A player can feature more than once" },
    (x) => ({ value: bestSpell(x) }),
    <BestSpells filter={filter} />,
  );
  add(
    RANKINGS.sixes(rows),
    { key: "6s", label: "Most sixes", about: "Most sixes" },
    (x) => ({ value: plural(x.bat.sixes, "six", "sixes") }),
    [col.sixes, col.fours, col.runs, col.bf, col.sr, col.perSix, col.inn, col.thirties, col.fifties, col.hundreds],
  );
  add(
    RANKINGS.fours(rows),
    { key: "4s", label: "Most fours", about: "Most fours" },
    (x) => ({ value: plural(x.bat.fours, "four") }),
    [col.fours, col.sixes, col.runs, col.bf, col.sr, col.perFour, col.inn, col.thirties, col.fifties, col.hundreds],
  );

  // Same qualifying idea as the super striker: 4+ overs, and a quarter of the busiest bowler's, in whole overs.
  const bowlers = rows.map((x) => ({ ...x, runs: x.bowl.runs, balls: x.bowl.balls }));
  add(
    economyRanking(bowlers),
    { key: "econ", label: "Best economy", about: `Fewest runs per over, at least ${getOverStr(economyMinBalls(bowlers))} overs` },
    (x) => ({ value: `Econ ${x.bowl.economy.toFixed(2)}`, detail: `${getOverStr(x.bowl.balls)} overs` }),
    [col.econ, col.overs, col.conceded, col.wkts, col.dots, col.maidens, col.best],
  );
  add(
    RANKINGS.dots(rows),
    { key: "dots", label: "Most dot balls", about: "Most dot balls bowled" },
    (x) => ({ value: plural(x.bowl.dots, "dot") }),
    [col.dots, col.dotRate, col.overs, col.maidens, col.wkts, col.econ],
  );
  add(
    RANKINGS.catches(rows),
    { key: "ct", label: "Most catches", about: "Most catches" },
    (x) => ({ value: plural(x.field.catches, "catch", "catches") }),
    [col.catches, col.runOuts, col.stumpings, col.m],
  );
  return out;
}

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "2-digit" });

/** The match a record came from, linked. */
function useMatchColumn<T extends MatchRef>(): Column<T> {
  const userRef = useUserRef();
  return {
    key: "match",
    label: "Match",
    fixed: true,
    value: (x) => (
      <Link
        to="/match/$matchId"
        params={{ matchId: x.matchId }}
        search={{ user: userRef ?? undefined }}
        className="inline-block max-w-44 truncate align-middle leading-10 underline-offset-2 hover:text-foreground hover:underline"
      >
        {x.matchName} · {dateFmt.format(new Date(x.date))}
      </Link>
    ),
  };
}

/** Innings boards come from the highlights, since a player can be on them twice. */
function InningsBoard<T extends MatchRef & { playerId: string; name: string }>({
  rows,
  columns,
}: {
  rows: T[] | undefined;
  columns: Column<T>[];
}) {
  const match = useMatchColumn<T>();
  return (
    <>
      <RecordsTable<T>
        rows={rows ?? []}
        isLoading={!rows}
        rowKey={(s) => `${s.matchId}-${s.playerId}-${rows?.indexOf(s)}`}
        player={(s) => ({ id: s.playerId, name: s.name })}
        columns={[...columns, match]}
      />
      {rows && rows.length >= HIGHLIGHT_MAX && (
        <p className="border-t p-3 text-center text-xs text-muted-foreground">Showing the top {HIGHLIGHT_MAX}</p>
      )}
    </>
  );
}

const SCORE_COLUMNS: Column<ScoreRecord>[] = [
  { key: "runs", label: "Runs", value: (s) => `${s.runs}${s.isNotout ? "*" : ""}`, sort: (s) => s.runs },
  { key: "b", label: "Balls", value: (s) => s.balls },
  {
    key: "sr",
    label: "SR",
    title: "runs per 100 balls",
    value: (s) => (s.balls ? Math.round((s.runs / s.balls) * 100) : "-"),
  },
  { key: "4s", label: "4s", value: (s) => s.fours },
  { key: "6s", label: "6s", value: (s) => s.sixes },
];

const SPELL_COLUMNS: Column<SpellRecord>[] = [
  { key: "fig", label: "Figures", value: (s) => `${s.runs}/${s.wickets}`, sort: spellRank },
  { key: "ov", label: "Overs", value: (s) => getOverStr(s.balls), sort: (s) => s.balls },
  {
    key: "econ",
    label: "Econ",
    title: "runs per over",
    low: true,
    value: (s) => (s.balls ? ((s.runs / s.balls) * 6).toFixed(2) : "-"),
    sort: (s) => (s.balls ? s.runs / s.balls : null),
  },
  { key: "dots", label: "Dots", value: (s) => s.dots },
  { key: "md", label: "Mdns", title: "maidens", value: (s) => s.maidens },
];

function BestScores({ filter }: { filter: HistoryFilter }) {
  const { data } = useHighlights(filter);
  return <InningsBoard rows={data?.highestScores} columns={SCORE_COLUMNS} />;
}

function BestSpells({ filter }: { filter: HistoryFilter }) {
  const { data } = useHighlights(filter);
  return <InningsBoard rows={data?.bestSpells} columns={SPELL_COLUMNS} />;
}

const GRID = "grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5";

/** Who's best at each thing. Every card opens its full leaderboard. */
function Leaders({ rows, filter, isLoading }: { rows: Row[]; filter: HistoryFilter; isLoading: boolean }) {
  const [mvp, ...others] = leadersOf(rows, filter);
  // Kept after closing so the sheet can animate out with its content.
  const [viewing, setViewing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const current = [mvp, ...others].find((l) => l?.key === viewing);
  const show = (key: string) => {
    setViewing(key);
    setOpen(true);
  };

  if (isLoading)
    return (
      <div className="space-y-3" aria-busy aria-label="Loading">
        <div className="bleed board h-[150px] p-4 sm:px-6 [&_.animate-pulse]:bg-white/15">
          <Skeleton className="h-3 w-32" />
          <div className="mt-3 flex justify-between">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-6 w-24" />
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2 border-t border-white/10 pt-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-1.5">
                <Skeleton className="h-4 w-8" />
                <Skeleton className="h-3 w-12" />
              </div>
            ))}
          </div>
        </div>
        <div className={GRID}>
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} className="h-[100px] rounded-2xl border bg-card px-3.5 py-3">
              <Skeleton className="mt-1 h-3 w-20" />
              <Skeleton className="mt-3 h-5 w-24" />
              <Skeleton className="mt-3 h-3.5 w-16" />
            </div>
          ))}
        </div>
      </div>
    );

  return (
    <div className="space-y-3">
      {mvp && (
        <div className="bleed board overflow-hidden tabular-nums">
          <button
            type="button"
            onClick={() => show(mvp.key)}
            className="block w-full p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70 sm:px-6"
          >
            <span className="flex items-center justify-between text-xs font-bold text-amber-400">
              {mvp.label}
              <ChevronRight className="size-4 text-board-muted" />
            </span>
            <span className="mt-1 flex items-baseline justify-between gap-3">
              <span className="truncate text-2xl font-bold">{mvp.top.r.name}</span>
              <span className="shrink-0 text-2xl font-black">{mvp.value}</span>
            </span>
            <span className="mt-3 grid grid-cols-4 gap-2 border-t border-white/10 pt-3">
              {(
                [
                  ["Matches", mvp.top.r.matchesPlayed],
                  ["Runs", mvp.top.bat.runs],
                  ["Wickets", mvp.top.bowl.wickets],
                  ["Catches", mvp.top.field.catches],
                ] as const
              ).map(([label, value]) => (
                <span key={label}>
                  <span className="block text-lg font-bold leading-snug">{value}</span>
                  <span className="block text-xs text-board-muted">{label}</span>
                </span>
              ))}
            </span>
          </button>
        </div>
      )}
      <ul className={GRID}>
        {others.map((l) => (
          <li key={l.key} className="min-w-0">
            <button
              type="button"
              onClick={() => show(l.key)}
              className="block w-full rounded-2xl border bg-card px-3.5 py-3 text-left tabular-nums transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted"
            >
              <span className="flex h-5 items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                {l.icon}
                <span className="min-w-0 flex-1 truncate">{l.label}</span>
                <ChevronRight className="size-3.5 shrink-0" />
              </span>
              <span className="mt-1 block truncate text-xl font-bold">{l.value}</span>
              <span className="mt-0.5 flex items-baseline justify-between gap-1.5">
                <span className="truncate text-sm font-semibold">{l.top.r.name}</span>
                {l.detail && <span className="shrink-0 text-xs text-muted-foreground">{l.detail}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <RecordSheet
        open={open && !!current}
        onOpenChange={setOpen}
        title={current?.label}
        description={current && `${current.about} · ${filterLabel(filter) || "All matches"}`}
      >
        {current?.key === "mvp" && (
          <div className="flex min-h-11 items-center justify-between border-b px-4 text-sm text-muted-foreground">
            How points are counted
            <PointsGuide scope="career" />
          </div>
        )}
        {current?.board}
      </RecordSheet>
    </div>
  );
}

export default Leaders;
