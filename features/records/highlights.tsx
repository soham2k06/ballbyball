import { Fragment, useState, type ReactNode } from "react";

import { Link } from "@tanstack/react-router";
import { Flame, Handshake, Skull, Target, Trophy, Zap } from "lucide-react";

import { useHighlights } from "@/api-hooks/use-highlights";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import type { HistoryFilter } from "@/lib/history";
import {
  HIGHLIGHT_MAX,
  MIN_PAIR_LOSS_RATE,
  MIN_PAIR_WIN_RATE,
  oversStr,
  type Highlights as HighlightsData,
  type MatchRef,
  type StreakRecord,
  type TeamTotal,
} from "@/lib/scoring";
import { cn } from "@/lib/utils";

import { SplitBar } from "@/components/progress-split";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import BallSummary from "@/features/match/scorer/ball-summary";
import { PlayerName } from "@/features/players/profile/player-profile";

import { filterLabel } from "./period-filter";
import { RecordSheet } from "./record-sheet";

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

interface Row {
  key: string;
  title: ReactNode;
  sub?: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
  /** Links the row to its match. */
  match?: MatchRef;
  /** Opens their profile from the title, on rows that aren't about one match. */
  player?: { id: string; name: string };
  below?: ReactNode;
}

const matchSub = (m: MatchRef) => `${m.matchName} · ${dateFmt.format(new Date(m.date))}`;

/** Ranked rows, each linking to its match when it has one. */
function RankList({ rows }: { rows: Row[] }) {
  const userRef = useUserRef();
  return (
    <ol className="divide-y">
      {rows.map((r, i) => {
        const body = (
          <>
            <span
              className={cn(
                "w-6 shrink-0 text-sm font-bold tabular-nums text-muted-foreground",
                i === 0 && "text-amber-600 dark:text-amber-400",
              )}
            >
              {i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-sm font-semibold">
                {r.player ? <PlayerName {...r.player}>{r.title}</PlayerName> : r.title}
              </span>
              {(r.sub || r.match) && (
                <span className="block truncate text-xs text-muted-foreground">{r.sub ?? matchSub(r.match!)}</span>
              )}
              {r.below}
            </span>
            <span className="shrink-0 text-right tabular-nums">
              <span className="block font-bold leading-snug">{r.value}</span>
              {r.detail && <span className="block text-xs text-muted-foreground">{r.detail}</span>}
            </span>
          </>
        );
        const cls = "flex min-h-14 items-center gap-1.5 px-4 py-2";
        return (
          <li key={r.key}>
            {r.match ? (
              <Link
                to="/match/$matchId"
                params={{ matchId: r.match.matchId }}
                search={{ user: userRef ?? undefined }}
                className={cn(
                  cls,
                  "transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:bg-muted",
                )}
              >
                {body}
              </Link>
            ) : (
              <div className={cls}>{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** One highlights leaderboard: how to turn the data into rows. */
interface BoardDef {
  title: string;
  empty?: string;
  /** Who qualifies, shown under the title, e.g. "min 4 matches". */
  note?: (h: HighlightsData) => string;
  rows: (h: HighlightsData) => Row[];
}

const TOP = 3;

function Board({ def, h, onViewAll }: { def: BoardDef; h: HighlightsData | undefined; onViewAll: () => void }) {
  const rows = h ? def.rows(h) : [];
  const note = h && def.note?.(h);
  return (
    <section className="bleed surface flex flex-col overflow-hidden">
      <header className="px-4 pb-1 pt-3">
        <h3 className="font-semibold">{def.title}</h3>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </header>
      {!h ? (
        // As tall as the top rows with "View all" under them.
        <div className="divide-y">
          {Array.from({ length: TOP }, (_, i) => (
            <div key={i} className="flex h-[57px] items-center justify-between gap-4 px-4 first:h-14">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-4 w-12" />
            </div>
          ))}
          <div className="h-11" />
        </div>
      ) : !rows.length ? (
        <p className="px-4 pb-4 pt-1 text-sm text-muted-foreground">{def.empty ?? "Nothing yet"}</p>
      ) : (
        <RankList rows={rows.slice(0, TOP)} />
      )}
      {rows.length > TOP && (
        <Button variant="ghost" className="mt-auto h-11 w-full rounded-none border-t text-primary" onClick={onViewAll}>
          View all {rows.length}
        </Button>
      )}
    </section>
  );
}

function Group({ icon: Icon, title, tone, children }: { icon: typeof Trophy; title: string; tone?: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <Icon className={cn("size-5 text-primary", tone)} /> {title}
      </h2>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}

const totalRows = (totals: TeamTotal[]): Row[] =>
  totals.map((t, i) => ({
    key: `${t.matchId}-${t.team}-${i}`,
    title: t.team,
    match: t,
    value: `${t.runs}/${t.wickets}`,
    detail: t.target ? `target ${t.target} · ${oversStr(t.balls)} ov` : `${oversStr(t.balls)} ov`,
  }));

const streakRows = (streaks: StreakRecord[], unit: string): Row[] =>
  streaks.map((s) => ({
    key: `${s.playerId}-${s.from}`,
    title: (
      <>
        {s.name}
        {s.current && (
          <span className="ml-1.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
            ongoing
          </span>
        )}
      </>
    ),
    player: { id: s.playerId, name: s.name },
    sub: `${dateFmt.format(new Date(s.from))} – ${dateFmt.format(new Date(s.to))}`,
    value: s.length,
    detail: unit,
  }));

/** "Rahul 34 & Amit 12": each batter with their own runs, tagged when one batted alone. */
const standTitle = (batters: { name: string; runs: number }[], solo: boolean) => (
  <>
    {batters.map((b, i) => (
      <Fragment key={i}>
        {i > 0 && " & "}
        {b.name} <span className="font-normal tabular-nums text-muted-foreground">{b.runs}</span>
      </Fragment>
    ))}
    {solo && (
      <span className="ml-1.5 rounded-full bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-400">
        solo
      </span>
    )}
  </>
);

/** "30 balls · SR 173" for a whole stand or pair. */
const standDetail = (runs: number, balls: number) =>
  `${balls} ball${balls === 1 ? "" : "s"}${balls ? ` · SR ${Math.round((runs / balls) * 100)}` : ""}`;

const BATTING_BOARDS: BoardDef[] = [
  {
    title: "Highest scores",
    rows: (h) =>
      h.highestScores.map((s, i) => ({
        key: `${s.matchId}-${s.playerId}-${i}`,
        title: s.name,
        match: s,
        value: `${s.runs}${s.isNotout ? "*" : ""}`,
        detail: `${s.balls} balls`,
      })),
  },
  {
    title: "Best partnerships",
    rows: (h) =>
      h.partnerships.map((p, i) => ({
        key: `${p.matchId}-${i}`,
        title: standTitle(p.batters, p.solo),
        match: p,
        value: `${p.runs}${p.unbroken ? "*" : ""}`,
        detail: standDetail(p.runs, p.balls),
      })),
  },
  ...([30, 50] as const).map(
    (mark): BoardDef => ({
      title: `Fastest ${mark}`,
      empty: `No ${mark}s yet`,
      rows: (h) =>
        h[`fastest${mark}`].map((f, i) => ({
          key: `${f.matchId}-${f.playerId}-${i}`,
          title: f.name,
          match: f,
          value: `${f.balls} balls`,
          detail: `ended ${f.finalRuns}${f.isNotout ? "*" : ""} (${f.finalBalls})`,
        })),
    }),
  ),
];

const GROUPS: { icon: typeof Trophy; title: string; tone?: string; boards: BoardDef[] }[] = [
  {
    icon: Trophy,
    title: "Team records",
    boards: [
      { title: "Highest totals", rows: (h) => totalRows(h.highestTotals) },
      { title: "Lowest totals", rows: (h) => totalRows(h.lowestTotals) },
      { title: "Highest successful chases", rows: (h) => totalRows(h.highestChases) },
    ],
  },
  { icon: Zap, title: "Batting", boards: BATTING_BOARDS },
  {
    icon: Flame,
    title: "Streaks",
    tone: "text-orange-500",
    boards: [
      { title: "Most wins in a row", empty: "Nobody yet", rows: (h) => streakRows(h.streaks.wins, "wins") },
      { title: "20+ scores in a row", empty: "Nobody yet", rows: (h) => streakRows(h.streaks.scores, "innings") },
      {
        title: "Wickets in consecutive matches",
        empty: "Nobody yet",
        rows: (h) => streakRows(h.streaks.wickets, "matches"),
      },
    ],
  },
  {
    icon: Target,
    title: "Bowling",
    boards: [
      {
        title: "Best bowling figures",
        rows: (h) =>
          h.bestSpells.map((s, i) => ({
            key: `${s.matchId}-${s.playerId}-${i}`,
            title: s.name,
            match: s,
            value: `${s.runs}/${s.wickets}`,
            detail: `${oversStr(s.balls)} ov`,
          })),
      },
    ],
  },
  {
    icon: Handshake,
    title: "Pairs",
    boards: [
      {
        title: "Best batting pairs",
        rows: (h) =>
          h.chemistry.batting.map((p) => ({
            key: p.ids.join(),
            title: standTitle(
              p.names.map((name, j) => ({ name, runs: p.split[j].runs })),
              p.solo,
            ),
            sub: `${p.stands} ${p.solo ? "solo stand" : "partnership"}${p.stands === 1 ? "" : "s"} · best ${p.best} · avg ${Math.round(p.runs / p.stands)}`,
            value: `${p.runs} runs`,
            detail: standDetail(p.runs, p.balls),
          })),
      },
      {
        title: "Best winning pairs",
        note: (h) => `min ${h.chemistry.minWinningMatches} matches, ${MIN_PAIR_WIN_RATE}%+`,
        empty: "No pair has played enough matches together yet",
        rows: (h) =>
          h.chemistry.winning.map((p) => ({
            key: p.ids.join(),
            title: p.names.join(" & "),
            sub: `won ${p.won} of ${p.played} matches together`,
            value: `${Math.round(p.winRate)}%`,
          })),
      },
    ],
  },
  {
    icon: Skull,
    title: "Hall of shame",
    tone: "text-rose-500",
    boards: [
      {
        title: "Most ducks",
        empty: "No ducks yet!",
        rows: (h) =>
          h.shame.ducks.map((d) => ({ key: d.playerId, title: d.name, player: { id: d.playerId, name: d.name }, sub: `in ${d.of} innings`, value: `🦆 ${d.count}` })),
      },
      {
        title: "Golden ducks",
        empty: "Nobody yet",
        rows: (h) =>
          h.shame.goldenDucks.map((d) => ({ key: d.playerId, title: d.name, player: { id: d.playerId, name: d.name }, sub: `in ${d.of} innings`, value: d.count })),
      },
      {
        title: "Most wides",
        rows: (h) =>
          h.shame.wides.map((d) => ({ key: d.playerId, title: d.name, player: { id: d.playerId, name: d.name }, sub: `in ${oversStr(d.of)} overs`, value: d.count })),
      },
      {
        title: "Most expensive overs",
        rows: (h) =>
          h.shame.expensiveOvers.map((o, i) => ({
            key: `${o.matchId}-${i}`,
            title: o.name,
            match: o,
            value: `${o.runs} runs`,
            below: (
              <ul className="mt-1 flex flex-wrap gap-1">
                {o.balls.map((b, j) => (
                  <BallSummary key={j} ball={b} size="xs" />
                ))}
              </ul>
            ),
          })),
      },
      {
        title: "Most expensive spells",
        rows: (h) =>
          h.shame.expensiveSpells.map((s, i) => ({
            key: `${s.matchId}-${s.playerId}-${i}`,
            title: s.name,
            match: s,
            value: `${s.runs}/${s.wickets}`,
            detail: `${oversStr(s.balls)} ov`,
          })),
      },
      {
        title: "Losing pairs",
        note: (h) => `min ${h.chemistry.minWinningMatches} matches, ${MIN_PAIR_LOSS_RATE}%+ lost`,
        empty: "No pair has played enough matches together yet",
        rows: (h) =>
          h.shame.losingPairs.map((p) => ({
            key: p.ids.join(),
            title: p.names.join(" & "),
            sub: `lost ${p.lost} of ${p.played} matches together`,
            value: `${Math.round(p.lossRate)}%`,
          })),
      },
    ],
  },
];

/** The best of everything, from team totals to the hall of shame. */
function Highlights({ filter }: { filter: HistoryFilter }) {
  const { data: h } = useHighlights(filter);
  // The board in the "view all" sheet, kept after closing so the sheet can animate out.
  const [viewing, setViewing] = useState<BoardDef | null>(null);
  const [open, setOpen] = useState(false);
  const bf = h?.batFirst;
  const decided = bf ? bf.batFirstWins + bf.chaseWins : 0;
  const first = decided ? Math.round((bf!.batFirstWins / decided) * 100) : 50;
  const all = h && viewing ? viewing.rows(h) : [];

  return (
    <div className="space-y-6">
      <section className="bleed surface space-y-2.5 px-4 py-3.5 tabular-nums">
        <div>
          <h2 className="font-semibold">Bat first or chase?</h2>
          {h ? (
            <p className="text-xs text-muted-foreground">
              {h.matches} match{h.matches === 1 ? "" : "es"}
              {!!bf?.ties && `, ${bf.ties} tied`}
            </p>
          ) : (
            <Skeleton className="my-[3px] h-2.5 w-16" />
          )}
        </div>
        {h && !decided ? (
          <p className="text-sm text-muted-foreground">No match has been won yet.</p>
        ) : (
          <>
            <SplitBar left={first} className="h-2.5" />
            <p className="flex justify-between gap-3 text-xs font-semibold">
              <span>{bf ? `Batting first won ${bf.batFirstWins} · ${first}%` : "Batting first"}</span>
              <span className="text-right">{bf ? `Chasing won ${bf.chaseWins} · ${100 - first}%` : "Chasing"}</span>
            </p>
          </>
        )}
      </section>

      {GROUPS.map((g) => (
        <Group key={g.title} icon={g.icon} title={g.title} tone={g.tone}>
          {g.boards.map((def) => (
            <Board
              key={def.title}
              def={def}
              h={h}
              onViewAll={() => {
                setViewing(def);
                setOpen(true);
              }}
            />
          ))}
        </Group>
      ))}

      <RecordSheet
        open={open}
        onOpenChange={setOpen}
        title={viewing?.title}
        description={[filterLabel(filter) || "All matches", h && viewing?.note?.(h)].filter(Boolean).join(" · ")}
      >
        <RankList rows={all} />
        {all.length >= HIGHLIGHT_MAX && (
          <p className="border-t p-3 text-center text-xs text-muted-foreground">Showing the top {HIGHLIGHT_MAX}</p>
        )}
      </RecordSheet>
    </div>
  );
}

export default Highlights;
