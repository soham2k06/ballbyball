import { abbreviateEntity } from "@/lib/utils";

interface TargetInfoProps {
  target: number;
  ballsRemaining: number;
  runs: number;
  curTeam: string | undefined;
}

/** One-line chase status, e.g. "IB need 35 off 18 · Target 57 · RRR 11.67". */
function TargetInfo({ ballsRemaining, target, runs, curTeam }: TargetInfoProps) {
  const remainingRuns = Math.max(target - runs, 0);
  const rrr = ballsRemaining > 0 ? ((remainingRuns / ballsRemaining) * 6).toFixed(2) : "-";

  return (
    <span className="tabular-nums">
      {abbreviateEntity(curTeam ?? "")} need {remainingRuns} off {ballsRemaining}
      <span className="font-normal text-muted-foreground">
        {" "}
        · Target {target} · RRR {rrr}
      </span>
    </span>
  );
}

export default TargetInfo;
