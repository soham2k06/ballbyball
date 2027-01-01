import { battingDetail, battingOrder, bowlingDetail, isRetirement, oversStr, type InningsState } from "@/lib/scoring";
import { cn } from "@/lib/utils";

import CapBadge from "@/components/cap-badge";

import { PlayerName } from "@/features/players/profile/player-profile";
import { ShotBar, ShotKey } from "@/features/players/stats/shots";

import { HEAD_ROW, NUM, NUM_LAST, ROW_2 } from "./layout";
import SectionCard from "./section-card";

type NameOf = (id: string) => string;

function Batter({ innings, id, nameOf }: { innings: InningsState; id: string; nameOf: NameOf }) {
  const d = battingDetail(innings.balls, id);
  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 truncate font-medium">
          <PlayerName id={id} name={nameOf(id)} />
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
              Dots <span className="font-semibold text-foreground">{d.dotPercent}%</span>
            </span>
          )}
          {d.runs > 0 && (
            <span>
              In boundaries <span className="font-semibold text-foreground">{d.boundaryPercent}%</span>
            </span>
          )}
        </span>
      </div>
    </li>
  );
}

/** How each batter scored and how each bowler's balls went, for one innings. */
function PlayerDetails({ innings, nameOf }: { innings: InningsState; nameOf: NameOf }) {
  const bowlers = [...new Set(innings.balls.filter((b) => !isRetirement(b)).map((b) => b.bowlerId))];
  return (
    <>
      <SectionCard title="How they scored">
        <ul className="divide-y">
          {battingOrder(innings.balls).map((id) => (
            <Batter key={id} innings={innings} id={id} nameOf={nameOf} />
          ))}
        </ul>
      </SectionCard>
      <SectionCard title="How they bowled">
        <table className="w-full table-fixed text-sm tabular-nums">
          <thead>
            <tr className={cn(HEAD_ROW, "border-b")}>
              <th className="px-4 text-left font-normal">Bowler</th>
              <th className={cn(NUM, "w-12")}>Dots</th>
              <th className={NUM}>4s</th>
              <th className={NUM}>6s</th>
              <th className={NUM}>Wd</th>
              <th className={NUM_LAST}>NB</th>
            </tr>
          </thead>
          <tbody>
            {bowlers.map((id) => {
              const d = bowlingDetail(innings.balls, id);
              return (
                <tr key={id} className={cn(ROW_2, "border-b last:border-0")}>
                  <td className="px-4">
                    <p className="truncate font-medium">
                      <PlayerName id={id} name={nameOf(id)} />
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
                  <td className={NUM_LAST}>{d.noBalls}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </SectionCard>
    </>
  );
}

export default PlayerDetails;
