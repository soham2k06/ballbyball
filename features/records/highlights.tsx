import { Fragment, useState, type ReactNode } from "react";

import { Link } from "@tanstack/react-router";
import { ChevronRight, Flame, Handshake, Skull, Swords, Target, Trophy, Zap } from "lucide-react";

import { useHighlights } from "@/api-hooks/use-highlights";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import { parseDateRange } from "@/lib/date-range";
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
import type { RecordsProps } from "@/types";

import ProgressSplit from "@/components/progress-split";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TabsContent } from "@/components/ui/tabs";

import BallSummary from "@/features/match/scorer/ball-summary";

import { rangeLabel } from "./date-picker";
import { RecordSheet } from "./record-sheet";

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const MEDALS = ["bg-amber-400 text-amber-950", "bg-slate-300 text-slate-900", "bg-orange-300 text-orange-950"];

interface Row {
  key: string;
  title: ReactNode;
  sub?: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
  /** Links the row to its match. */
  match?: MatchRef;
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
                "flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums",
                MEDALS[i] ?? "bg-muted",
              )}
            >
              {i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{r.title}</span>
              {(r.sub || r.match) && (
                <span className="block truncate text-xs text-muted-foreground">{r.sub ?? matchSub(r.match!)}</span>
              )}
              {r.below}
            </span>
            <span className="shrink-0 text-right tabular-nums">
              <span className="block text-sm font-bold">{r.value}</span>
              {r.detail && <span className="block text-[11px] text-muted-foreground">{r.detail}</span>}
            </span>
          </>
        );
        const cls = "flex items-center gap-2.5 px-3 py-2";
        return (
          <li key={r.key}>
            {r.match ? (
              <Link
                to="/match/$matchId"
                params={{ matchId: r.match.matchId }}
                search={{ user: userRef ?? undefined }}
                className={cn(cls, "transition-colors hover:bg-muted/50 active:bg-muted")}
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

const Skeletons = ({ n = 3 }: { n?: number }) => (
  <div className="space-y-2 p-3">
    {[...Array(n)].map((_, i) => (
      <Skeleton key={i} className="h-9 w-full" />
    ))}
  </div>
);

/** One highlights leaderboard: how to turn the API data into rows. */
interface BoardDef {
  title: string;
  empty?: string;
  /** Who qualifies, shown beside the title, e.g. "min 4 matches". */
  // eslint-disable-next-line no-unused-vars
  note?: (h: HighlightsData) => string;
  // eslint-disable-next-line no-unused-vars
  rows: (h: HighlightsData) => Row[];
}

function Board({
  def,
  h,
  isLoading,
  onViewAll,
}: {
  def: BoardDef;
  h: HighlightsData | undefined;
  isLoading: boolean;
  onViewAll: () => void;
}) {
  const rows = h ? def.rows(h) : [];
  const note = h && def.note?.(h);
  return (
    <section className="rounded-xl border bg-card">
      <div className="flex items-center justify-between gap-2 border-b py-1 pl-3 pr-1">
        <h3 className="min-w-0 truncate py-1 text-sm font-semibold">
          {def.title}
          {note && <span className="ml-1.5 text-xs font-normal text-muted-foreground">{note}</span>}
        </h3>
        {!isLoading && rows.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-0.5 px-2 text-xs text-muted-foreground"
            onClick={onViewAll}
          >
            View all <ChevronRight className="size-3.5" />
          </Button>
        )}
      </div>
      {isLoading ? (
        <Skeletons />
      ) : !rows.length ? (
        <p className="px-3 py-5 text-center text-xs text-muted-foreground">{def.empty ?? "Nothing yet"}</p>
      ) : (
        <RankList rows={rows} />
      )}
    </section>
  );
}

function Group({ icon: Icon, title, tone, children }: { icon: typeof Trophy; title: string; tone?: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-1.5 font-semibold">
        <Icon className={cn("size-4 text-primary", tone)} /> {title}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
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
          h.shame.ducks.map((d) => ({ key: d.playerId, title: d.name, sub: `in ${d.of} innings`, value: `🦆 ${d.count}` })),
      },
      {
        title: "Golden ducks",
        empty: "Nobody yet",
        rows: (h) =>
          h.shame.goldenDucks.map((d) => ({ key: d.playerId, title: d.name, sub: `in ${d.of} innings`, value: d.count })),
      },
      {
        title: "Most wides",
        rows: (h) =>
          h.shame.wides.map((d) => ({ key: d.playerId, title: d.name, sub: `in ${oversStr(d.of)} overs`, value: d.count })),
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

/** Only mounted while the tab is open, so the extra request waits until then. */
function Highlights(props: RecordsProps) {
  return (
    <TabsContent value="highlights" className="mt-0 space-y-6">
      <HighlightsBody {...props} />
    </TabsContent>
  );
}

function HighlightsBody({ date, matches }: RecordsProps) {
  const { data: h, isFetching } = useHighlights({ matches, date });
  // The board in the "view all" sheet, kept after closing so the sheet can animate out.
  const [viewing, setViewing] = useState<BoardDef | null>(null);
  const [open, setOpen] = useState(false);
  const loading = isFetching || !h;
  const bf = h?.batFirst;
  const decided = bf ? bf.batFirstWins + bf.chaseWins : 0;
  const pct = (n: number) => (decided ? Math.round((n / decided) * 100) : 0);

  return (
    <>
      <section className="rounded-xl border bg-card p-3">
        <ProgressSplit
          isLoading={loading}
          title="Batting first vs chasing"
          points={bf && decided ? [pct(bf.batFirstWins), 100 - pct(bf.batFirstWins)] : [50, 50]}
          labels={
            bf
              ? [`Batting first won ${bf.batFirstWins}`, `Chasing won ${bf.chaseWins}${bf.ties ? ` · ${bf.ties} tied` : ""}`]
              : undefined
          }
        />
      </section>

      {GROUPS.map((g) => (
        <Group key={g.title} icon={g.icon} title={g.title} tone={g.tone}>
          {g.boards.map((def) => (
            <Board
              key={def.title}
              def={def}
              h={h}
              isLoading={loading}
              onViewAll={() => {
                setViewing(def);
                setOpen(true);
              }}
            />
          ))}
        </Group>
      ))}

      {h && !h.matches && (
        <p className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
          <Swords className="size-4" /> Play a match to start the records
        </p>
      )}

      <RecordSheet open={open} onOpenChange={setOpen} title={viewing?.title} description={[filterLabel(matches, date), h && viewing?.note?.(h)].filter(Boolean).join(" · ")}>
        {viewing && <FullBoard def={viewing} matches={matches} date={date} enabled={open} />}
      </RecordSheet>
    </>
  );
}

/** The whole list for one board, loaded when a sheet first opens (one request serves every board). */
function FullBoard({ def, matches, date, enabled }: RecordsProps & { def: BoardDef; enabled: boolean }) {
  const { data, isPending } = useHighlights({ matches, date, full: true, enabled });
  if (isPending) return <Skeletons n={8} />;
  const rows = data ? def.rows(data) : [];
  if (!rows.length)
    return <p className="px-3 py-10 text-center text-sm text-muted-foreground">{def.empty ?? "Nothing yet"}</p>;
  return (
    <>
      <RankList rows={rows} />
      {rows.length >= HIGHLIGHT_MAX && (
        <p className="border-t px-3 py-3 text-center text-xs text-muted-foreground">Showing the top {HIGHLIGHT_MAX}</p>
      )}
    </>
  );
}

/** What the records filters cover, e.g. "Last 10 matches · 3 Mar – 9 Mar 25". */
function filterLabel(matches: string | null, date: string | null) {
  const n = matches ?? "10";
  const range = parseDateRange(date);
  return `${n === "all" ? "All matches" : `Last ${n} matches`}${range ? ` · ${rangeLabel(range.from, range.to)}` : ""}`;
}

export default Highlights;
