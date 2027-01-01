import { matchPhases, phaseScore, round, type MatchState } from "@/lib/scoring";

import { cn } from "@/lib/utils";

import { HEAD_ROW, ROW_2 } from "./layout";
import SectionCard from "./section-card";

/** Runs and wickets in the opening, middle and final overs. Hidden for matches too short to split. */
function Phases({ state, overs }: { state: MatchState; overs: number }) {
  const phases = matchPhases(overs);
  if (!phases.length) return null;

  return (
    <SectionCard title="Match phases">
      <table className="w-full table-fixed text-sm tabular-nums">
        <thead>
          <tr className={cn(HEAD_ROW, "border-b")}>
            <th className="w-24 px-4 text-left font-normal">Overs</th>
            {state.innings.map((inn) => (
              <th
                key={inn.index}
                className="truncate px-4 text-right font-normal"
              >
                {inn.battingTeam.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {phases.map((p) => (
            <tr key={p.name} className={cn(ROW_2, "border-b last:border-0")}>
              <th scope="row" className="px-4 text-left font-medium">
                {p.name}
                <span className="block text-xs font-normal text-muted-foreground">
                  {p.from === p.to ? p.from : `${p.from}–${p.to}`}
                </span>
              </th>
              {state.innings.map((inn) => {
                // Some old matches ran past their set overs; the last phase takes those
                // balls, so the phases always add up to the total.
                const to = p.name === "Final" ? Infinity : p.to;
                const s = phaseScore(inn.balls, { from: p.from, to });
                return (
                  <td key={inn.index} className="px-4 text-right">
                    {s ? (
                      <>
                        <span className="font-semibold">
                          {s.runs}/{s.wickets}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          RR {round(s.runRate)}
                        </span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">–</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </SectionCard>
  );
}

export default Phases;
