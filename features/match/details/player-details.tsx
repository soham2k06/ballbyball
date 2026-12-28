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
import { ShotBar, ShotKey } from "@/features/players/stats/shots";

type NameOf = (id: string) => string;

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
      <ShotBar detail={d} />
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs tabular-nums text-muted-foreground">
        <ShotKey detail={d} />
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
