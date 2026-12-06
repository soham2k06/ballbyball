// Frozen copy of the pre-revamp scoring functions (lib/utils.ts at commit 7a52c7a).
// Only used to verify the data migration. Do not use in the app.

const invalidBalls = ["-4", "-3", "-2"];
const notBowlersWicket = new Set([5, 7, 8]);

export const legacyCalcRuns = (ballEvents: string[], forPlayerRuns?: boolean) =>
  ballEvents
    .filter((ball) => !(ball.includes("-1") && !ball.split("_")[3]))
    .map((event) =>
      event.includes("-3")
        ? (Number(event.slice(2)) + Number(!forPlayerRuns)).toString()
        : event.includes("-5")
          ? (Number(!forPlayerRuns) * Number(event.slice(2))).toString()
          : event.includes("-2")
            ? (Number(event.slice(2)) + Number(!forPlayerRuns)).toString()
            : event.slice(-1),
    )
    .reduce((acc, cur) => acc + Number(cur), 0);

export const legacyCalcWickets = (ballEvents: string[], forPlayer?: boolean) =>
  ballEvents.filter((ball) => {
    if (!ball.includes("-1")) return false;
    if (!forPlayer) return true;
    return !notBowlersWicket.has(Number(ball.split("_")[1]));
  }).length;

export const legacyIsValidBall = (ball: string, countNB?: boolean) =>
  !invalidBalls.includes(ball) &&
  !ball.includes("-2") &&
  !(!countNB && ball.includes("-3"));

export function legacyGetScore({
  balls,
  forBatsman,
  forBowler,
}: {
  balls: string[];
  forBatsman?: boolean;
  forBowler?: boolean;
}) {
  return {
    runs: legacyCalcRuns(balls, forBatsman),
    totalBalls: balls.filter((b) => legacyIsValidBall(b, forBatsman)).length,
    wickets: legacyCalcWickets(balls, forBowler),
  };
}

export function legacyFielding(types: { type: string; bowlerId: string }[], playerId: string) {
  let catches = 0;
  let runOuts = 0;
  let stumpings = 0;
  for (const { type, bowlerId } of types) {
    if (type === "-1_4" && bowlerId === playerId) catches++;
    else if (type.split("_")[2] === playerId) {
      if (type.includes("_3_")) catches++;
      if (type.includes("_5_")) runOuts++;
      if (type.includes("_6_")) stumpings++;
    }
  }
  return { catches, runOuts, stumpings };
}
