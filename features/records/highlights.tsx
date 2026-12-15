import type { ReactNode } from "react";

import { Link } from "@tanstack/react-router";
import { Flame, Handshake, Skull, Swords, Trophy, Zap } from "lucide-react";

import { useHighlights } from "@/api-hooks/use-highlights";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import { oversStr, type MatchRef, type StreakRecord, type TeamTotal } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import type { RecordsProps } from "@/types";

import BallSummary from "@/features/match/scorer/ball-summary";

import ProgressSplit from "@/components/progress-split";
import { Skeleton } from "@/components/ui/skeleton";
import { TabsContent } from "@/components/ui/tabs";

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

function Board({ title, rows, isLoading, empty = "Nothing yet" }: { title: string; rows: Row[]; isLoading: boolean; empty?: string }) {
  const userRef = useUserRef();
  return (
    <section className="rounded-xl border bg-card">
      <h3 className="border-b px-3 py-2 text-sm font-semibold">{title}</h3>
      {isLoading ? (
        <div className="space-y-2 p-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      ) : !rows.length ? (
        <p className="px-3 py-5 text-center text-xs text-muted-foreground">{empty}</p>
      ) : (
        <ol className="divide-y">
          {rows.map((r, i) => {
            const body = (
              <>
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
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
    key: s.playerId,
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

      <Group icon={Trophy} title="Team records">
        <Board title="Highest totals" isLoading={loading} rows={totalRows(h?.highestTotals ?? [])} />
        <Board title="Lowest totals" isLoading={loading} rows={totalRows(h?.lowestTotals ?? [])} />
        <Board title="Highest successful chases" isLoading={loading} rows={totalRows(h?.highestChases ?? [])} />
      </Group>

      <Group icon={Zap} title="Batting">
        <Board
          title="Highest scores"
          isLoading={loading}
          rows={(h?.highestScores ?? []).map((s, i) => ({
            key: `${s.matchId}-${s.playerId}-${i}`,
            title: s.name,
            match: s,
            value: `${s.runs}${s.isNotout ? "*" : ""}`,
            detail: `${s.balls} balls`,
          }))}
        />
        <Board
          title="Best partnerships"
          isLoading={loading}
          rows={(h?.partnerships ?? []).map((p, i) => ({
            key: `${p.matchId}-${i}`,
            title: p.batters.map((b) => b.name).join(" & "),
            match: p,
            value: `${p.runs}${p.unbroken ? "*" : ""}`,
            detail: `${p.balls} balls`,
          }))}
        />
        {([30, 50] as const).map((mark) => (
          <Board
            key={mark}
            title={`Fastest ${mark}`}
            isLoading={loading}
            empty={`No ${mark}s yet`}
            rows={(h?.[`fastest${mark}`] ?? []).map((f, i) => ({
              key: `${f.matchId}-${f.playerId}-${i}`,
              title: f.name,
              match: f,
              value: `${f.balls} balls`,
              detail: `ended ${f.finalRuns}${f.isNotout ? "*" : ""} (${f.finalBalls})`,
            }))}
          />
        ))}
      </Group>

      <Group icon={Flame} title="Streaks" tone="text-orange-500">
        <Board title="Most wins in a row" isLoading={loading} empty="Nobody yet" rows={streakRows(h?.streaks.wins ?? [], "wins")} />
        <Board title="20+ scores in a row" isLoading={loading} empty="Nobody yet" rows={streakRows(h?.streaks.scores ?? [], "innings")} />
        <Board
          title="Wickets in consecutive matches"
          isLoading={loading}
          empty="Nobody yet"
          rows={streakRows(h?.streaks.wickets ?? [], "matches")}
        />
      </Group>

      <Group icon={Handshake} title="Pairs">
        <Board
          title="Best batting pairs"
          isLoading={loading}
          rows={(h?.chemistry.batting ?? []).map((p) => ({
            key: p.ids.join(),
            title: p.names.join(" & "),
            sub: `${p.stands} partnership${p.stands === 1 ? "" : "s"} · best ${p.best}`,
            value: `${p.runs} runs`,
            detail: `avg ${Math.round(p.runs / p.stands)}`,
          }))}
        />
        <Board
          title="Best winning pairs"
          isLoading={loading}
          empty="Needs 3 matches on the same team"
          rows={(h?.chemistry.winning ?? []).map((p) => ({
            key: p.ids.join(),
            title: p.names.join(" & "),
            sub: `won ${p.won} of ${p.played} matches together`,
            value: `${Math.round(p.winRate)}%`,
          }))}
        />
      </Group>

      <Group icon={Skull} title="Hall of shame" tone="text-rose-500">
        <Board
          title="Most ducks"
          isLoading={loading}
          empty="No ducks yet!"
          rows={(h?.shame.ducks ?? []).map((d) => ({
            key: d.playerId,
            title: d.name,
            sub: `in ${d.of} innings`,
            value: `🦆 ${d.count}`,
          }))}
        />
        <Board
          title="Golden ducks"
          isLoading={loading}
          empty="Nobody yet"
          rows={(h?.shame.goldenDucks ?? []).map((d) => ({
            key: d.playerId,
            title: d.name,
            sub: `in ${d.of} innings`,
            value: d.count,
          }))}
        />
        <Board
          title="Most wides"
          isLoading={loading}
          rows={(h?.shame.wides ?? []).map((d) => ({
            key: d.playerId,
            title: d.name,
            sub: `in ${oversStr(d.of)} overs`,
            value: d.count,
          }))}
        />
        <Board
          title="Most expensive overs"
          isLoading={loading}
          rows={(h?.shame.expensiveOvers ?? []).map((o, i) => ({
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
          }))}
        />
        <Board
          title="Most expensive spells"
          isLoading={loading}
          rows={(h?.shame.expensiveSpells ?? []).map((s, i) => ({
            key: `${s.matchId}-${s.playerId}-${i}`,
            title: s.name,
            match: s,
            value: `${s.runs}/${s.wickets}`,
            detail: `${oversStr(s.balls)} ov`,
          }))}
        />
      </Group>

      {h && !h.matches && (
        <p className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
          <Swords className="size-4" /> Play a match to start the records
        </p>
      )}
    </>
  );
}

export default Highlights;
