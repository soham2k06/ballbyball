// A small, explainable win-probability model for the chasing side.
//
// The first innings sets the scoring environment: par is the target spread over
// the full innings. From there we estimate what the chasing side will add with
// the balls and wickets it has left, and treat the outcome as normally
// distributed around that estimate. No historical data needed, so it works the
// same for a 3-over garden game and a 20-over match.

export interface ChaseSituation {
  target: number;
  /** Runs scored so far by the chasing side. */
  runs: number;
  wickets: number;
  legalBalls: number;
  maxBalls: number;
  maxWickets: number;
}

/** Standard normal CDF (Abramowitz–Stegun 7.1.26, error < 1.5e-7). */
function normalCdf(z: number) {
  const t = 1 / (1 + 0.3275911 * (Math.abs(z) / Math.SQRT2));
  const poly =
    t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

/**
 * Probability (0..1) that the chasing side wins from this position.
 * A tie counts as half a win, so a level finish sits around 50%.
 */
export function chaseWinProbability(s: ChaseSituation): number {
  const need = s.target - s.runs;
  const ballsLeft = s.maxBalls - s.legalBalls;
  const wicketsLeft = s.maxWickets - s.wickets;
  if (need <= 0) return 1;
  // Out of balls or wickets: scores level is a tie, anything else a loss.
  if (ballsLeft <= 0 || wicketsLeft <= 0) return need === 1 ? 0.5 : 0;

  // Runs per ball the first innings managed (floored so tiny targets still behave).
  const par = Math.max(s.target / s.maxBalls, 0.5);
  // A side rarely bats out its overs on its last wickets: cap the balls it can
  // expect to survive. Twice the "fair share" per wicket keeps full-strength
  // sides uncapped.
  const ballsPerWicket = Math.max(6, (s.maxBalls / s.maxWickets) * 2);
  const effBalls = Math.min(ballsLeft, wicketsLeft * ballsPerWicket);
  // Losing the last few wickets slows the scoring; the first couple barely matter.
  const rate = par * Math.min(1, 0.55 + 0.6 * (wicketsLeft / s.maxWickets));

  const expected = rate * effBalls;
  const sd = Math.max(1.2, 1.5 * par) * Math.sqrt(effBalls);
  // need - 0.5: reaching need - 1 is a tie (half a win).
  return normalCdf((expected - (need - 0.5)) / sd);
}

/** Win probability as a whole percentage, clamped to 1..99 unless the result is decided. */
export function winPercent(p: number) {
  if (p >= 1) return 100;
  if (p <= 0) return 0;
  return Math.min(99, Math.max(1, Math.round(p * 100)));
}
