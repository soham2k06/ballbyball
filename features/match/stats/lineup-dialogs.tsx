import type { Scorer } from "@/lib/hooks/use-scorer";
import { battingLine, bowlingLine, currentInnings, oversStr } from "@/lib/scoring";

import { SelectBatsman, SelectBowler } from "@/features/match/players-selection";

export type LineupEdit = "batsmen" | "bowler";

/** Manual lineup changes mid-innings: swap who is batting or who is bowling. */
function LineupDialogs({
  editing,
  scorer,
  nameOf,
  onClose,
}: {
  editing: LineupEdit | null;
  scorer: Scorer;
  // eslint-disable-next-line no-unused-vars
  nameOf: (id: string) => string;
  onClose: () => void;
}) {
  const { state, data, actions } = scorer;
  const inn = currentInnings(state);
  const notOut = inn.battingTeam.playerIds.filter((id) => !inn.outIds.includes(id));

  if (editing === "batsmen" && notOut.length > 0)
    return (
      <SelectBatsman
        open
        teamName={inn.battingTeam.name}
        title="Change batters"
        players={inn.battingTeam.playerIds.map((id) => {
          const out = inn.outIds.includes(id);
          const bowling = !out && id === data.lineup.bowlerId;
          const line = battingLine(inn.balls, id);
          return {
            id,
            name: nameOf(id),
            disabled: out,
            note: out ? "Out" : bowling ? "Bowling" : undefined,
            warn: bowling,
            detail: line.balls || line.runs || out ? `${line.runs} (${line.balls})` : undefined,
          };
        })}
        count={Math.min(2, notOut.length)}
        positions={["Striker", "Non-striker"]}
        initial={[data.lineup.strikerId, data.lineup.nonStrikerId].filter((x): x is string => !!x)}
        onSubmit={(ids) => {
          if (actions.setBatsmen(ids[0] ?? null, ids[1] ?? null)) onClose();
        }}
        onClose={onClose}
      />
    );

  if (editing === "bowler")
    return (
      <SelectBowler
        open
        teamName={inn.bowlingTeam.name}
        players={inn.bowlingTeam.playerIds.map((id) => {
          const line = bowlingLine(inn.balls, id);
          const batting = id === data.lineup.strikerId || id === data.lineup.nonStrikerId;
          return {
            id,
            name: nameOf(id),
            disabled: batting,
            note: batting ? "Batting" : undefined,
            detail: line.balls
              ? `${oversStr(line.balls)} overs · ${line.runs} runs · ${line.wickets} wicket${line.wickets === 1 ? "" : "s"}`
              : undefined,
          };
        })}
        initial={data.lineup.bowlerId}
        onSubmit={(id) => {
          if (actions.selectBowler(id)) onClose();
        }}
        onClose={onClose}
      />
    );

  return null;
}

export default LineupDialogs;
