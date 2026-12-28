import {
  battingDetail,
  battingOrder,
  bowlingDetail,
  isRetirement,
  oversStr,
  type InningsState,
} from "@/lib/scoring";
import { cn } from "@/lib/utils";

import CapBadge from "@/components/cap-badge";

import { PlayerName } from "@/features/players/profile/player-profile";

type NameOf = (id: string) => string;

/** Same colours as the ball bubbles for fours and sixes. */
const SHOTS = [
  { key: "ones", label: "1s", runs: 1, tone: "bg-primary/40" },
  { key: "twos", label: "2s", runs: 2, tone: "bg-primary/70" },
  { key: "threes", label: "3s", runs: 3, tone: "bg-primary" },
  { key: "fours", label: "4s", runs: 4, tone: "bg-emerald-500" },
  { key: "sixes", label: "6s", runs: 6, tone: "bg-amber-500" },
] as const;

function Head({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="px-3 pb-1 pt-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">
      {children}
    </h3>
  );
}

function Batter({
  innings,
  id,
  nameOf,
}: {
  innings: InningsState;
  id: string;
  nameOf: NameOf;
}) {
  const d = battingDetail(innings.balls, id);
  return (
    <li className="relative space-y-1.5 px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 truncate font-medium">
          <PlayerName id={id} name={nameOf(id)} fill />
          <CapBadge playerId={id} className="ml-1" />
        </span>
        <span className="shrink-0 tabular-nums">
          <span className="font-bold">
            {d.runs}
            {!d.isOut && "*"}
          </span>{" "}
          <span className="text-xs text-muted-foreground">({d.balls})</span>
        </span>
      </div>
      {d.runs > 0 && (
        <div
          aria-hidden
          className="flex h-1.5 overflow-hidden rounded-full bg-muted"
        >
          {SHOTS.map((s) => (
            <div
              key={s.key}
              className={s.tone}
              style={{ width: `${((d[s.key] * s.runs) / d.runs) * 100}%` }}
            />
          ))}
        </div>
      )}
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs tabular-nums text-muted-foreground">
        <span className="flex flex-wrap gap-x-3">
          {SHOTS.filter((s) => d[s.key] > 0).map((s) => (
            <span key={s.key} className="flex items-center gap-1">
              <span aria-hidden className={cn("size-2 rounded-full", s.tone)} />
              {s.label}{" "}
              <span className="font-semibold text-foreground">{d[s.key]}</span>
            </span>
          ))}
        </span>
        <span className="flex gap-x-3">
          {d.balls > 0 && (
            <span>
              Dots{" "}
              <span className="font-semibold text-foreground">
                {d.dotPercent}%
              </span>
            </span>
          )}
          {d.runs > 0 && (
            <span>
              In boundaries{" "}
              <span className="font-semibold text-foreground">
                {d.boundaryPercent}%
              </span>
            </span>
          )}
        </span>
      </div>
    </li>
  );
}

const NUM = "w-10 px-1 py-2 text-right";

/** How each batter scored and how each bowler's balls went, for one innings. */
function PlayerDetails({
  innings,
  nameOf,
}: {
  innings: InningsState;
  nameOf: NameOf;
}) {
  const bowlers = [
    ...new Set(
      innings.balls.filter((b) => !isRetirement(b)).map((b) => b.bowlerId),
    ),
  ];
  return (
    <>
      <Head>How they scored</Head>
      <ul className="divide-y">
        {battingOrder(innings.balls).map((id) => (
          <Batter key={id} innings={innings} id={id} nameOf={nameOf} />
        ))}
      </ul>
      <div className="border-t">
        <Head>How they bowled</Head>
        <table className="w-full table-fixed text-sm tabular-nums">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="px-3 py-2 text-left font-medium">Bowler</th>
              <th className={cn(NUM, "w-14 font-medium")}>Dots</th>
              <th className={cn(NUM, "font-medium")}>4s</th>
              <th className={cn(NUM, "font-medium")}>6s</th>
              <th className={cn(NUM, "font-medium")}>Wd</th>
              <th className={cn(NUM, "w-12 pr-3 font-medium")}>NB</th>
            </tr>
          </thead>
          <tbody>
            {bowlers.map((id) => {
              const d = bowlingDetail(innings.balls, id);
              return (
                <tr key={id} className="border-b last:border-0">
                  <td className="relative px-3 py-2">
                    <p className="truncate font-medium">
                      <PlayerName id={id} name={nameOf(id)} fill />
                      <CapBadge playerId={id} className="ml-1" />
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {d.runs}/{d.wickets} ({oversStr(d.balls)})
                    </p>
                  </td>
                  <td className={cn(NUM, "font-semibold")}>{d.dotPercent}%</td>
                  <td className={NUM}>{d.fours}</td>
                  <td className={NUM}>{d.sixes}</td>
                  <td className={NUM}>{d.wides}</td>
                  <td className={cn(NUM, "pr-3")}>{d.noBalls}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default PlayerDetails;
