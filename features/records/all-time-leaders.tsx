import { Crown } from "lucide-react";

import { useRecords } from "@/api-hooks/use-records";
import { capHolders, careerBatting, careerBowling, careerFielding, superStriker } from "@/lib/scoring";
import { calcBestPerformance, cn, getMVP, getOverStr } from "@/lib/utils";
import type { RecordType } from "@/types";

import { Skeleton } from "@/components/ui/skeleton";

interface Leader {
  key: string;
  label: string;
  tone: string;
  name: string;
  value: string;
  detail?: string;
}

function leaders(records: RecordType[]): Leader[] {
  const rows = records.map((r) => ({
    r,
    bat: careerBatting(r.id, r.batBalls),
    bowl: careerBowling(r.id, r.bowlBalls),
    field: careerFielding(r.id, r.fieldBalls),
  }));
  type Row = (typeof rows)[number];
  const top = (score: (x: Row) => number, tie: (a: Row, b: Row) => number = () => 0) =>
    rows.filter((x) => score(x) > 0).sort((a, b) => score(b) - score(a) || tie(a, b))[0];

  const out: Leader[] = [];
  const add = (row: Row | undefined, l: Omit<Leader, "name">) => row && out.push({ ...l, name: row.r.name });

  const mvp = calcBestPerformance({ playersPerformance: getMVP(records) })[0];
  if (mvp && (mvp.points ?? 0) > 0)
    out.push({ key: "mvp", label: "MVP", tone: "text-amber-600 dark:text-amber-400", name: mvp.name, value: `${mvp.points} pts` });

  // Same holders the cap badges show everywhere else.
  const caps = capHolders(records);
  const runs = rows.find((x) => x.r.id === caps.orange?.id);
  add(runs, {
    key: "runs",
    label: "Orange cap",
    tone: "text-orange-600 dark:text-orange-400",
    value: `${runs?.bat.runs} runs`,
    detail: runs && `SR ${Math.round(runs.bat.strikeRate)}`,
  });

  const wkts = rows.find((x) => x.r.id === caps.purple?.id);
  add(wkts, {
    key: "wkts",
    label: "Purple cap",
    tone: "text-purple-600 dark:text-purple-400",
    value: `${wkts?.bowl.wickets} wickets`,
    detail: wkts && `Econ ${wkts.bowl.economy.toFixed(1)}`,
  });

  const hs = top((x) => x.bat.highest.runs, (a, b) => a.bat.highest.balls - b.bat.highest.balls);
  add(hs, {
    key: "hs",
    label: "Highest score",
    tone: "text-primary",
    value: hs ? `${hs.bat.highest.runs}${hs.bat.highest.isNotout ? "*" : ""}` : "",
    detail: hs && `${hs.bat.highest.balls} balls`,
  });

  // Fastest scorer among batters who've faced enough balls (20+, and a quarter of the busiest batter's).
  const striker = superStriker(rows.map((x) => ({ ...x, runs: x.bat.runs, balls: x.bat.balls })));
  add(striker ?? undefined, {
    key: "sr",
    label: "Super striker",
    tone: "text-primary",
    value: striker ? `SR ${Math.round(striker.bat.strikeRate)}` : "",
    detail: striker ? `${striker.bat.balls} balls` : undefined,
  });

  const best = rows
    .filter((x) => x.bowl.bestSpell && x.bowl.bestSpell.wickets > 0)
    .sort((a, b) => b.bowl.bestSpell!.wickets - a.bowl.bestSpell!.wickets || a.bowl.bestSpell!.runs - b.bowl.bestSpell!.runs)[0];
  add(best, {
    key: "best",
    label: "Best bowling",
    tone: "text-primary",
    value: best ? `${best.bowl.bestSpell!.wickets}/${best.bowl.bestSpell!.runs}` : "",
    detail: best && `${getOverStr(best.bowl.bestSpell!.balls)} overs`,
  });

  const sixes = top((x) => x.bat.sixes);
  add(sixes, { key: "6s", label: "Most sixes", tone: "text-primary", value: `${sixes?.bat.sixes} sixes` });

  const catches = top((x) => x.field.catches);
  add(catches, { key: "ct", label: "Most catches", tone: "text-primary", value: `${catches?.field.catches} catches` });

  return out;
}

/** All-time leaders, independent of the records filters below. */
function AllTimeLeaders() {
  const { records = [], isFetching } = useRecords({ matches: "all", date: null });
  const list = leaders(records);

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
        <ul className="flex snap-x gap-2 overflow-x-auto px-4 pb-1 pt-0.5 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 lg:grid-cols-8 [&::-webkit-scrollbar]:hidden">
          {list.map((l) => (
            <li key={l.key} className="w-36 shrink-0 snap-start rounded-xl border bg-card px-3 py-2.5 sm:w-auto">
              <p className={cn("truncate text-[11px] font-bold uppercase tracking-wide", l.tone)}>{l.label}</p>
              <p className="mt-1 truncate font-semibold">{l.name}</p>
              <p className="truncate text-sm tabular-nums">
                <span className="font-bold">{l.value}</span>
                {l.detail && <span className="text-xs text-muted-foreground"> · {l.detail}</span>}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed py-4 text-center text-sm text-muted-foreground">
          No matches yet
        </p>
      )}
    </section>
  );
}

export default AllTimeLeaders;
