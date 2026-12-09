// A small, explainable win-probability model for the chasing side.
//
// The first innings sets the scoring environment: par is the target spread over
// the full innings, nudged toward a typical scoring rate for the format (so 115
// in 10 overs reads as a hard chase, not a coin toss). As the chase goes on, the chasing side's own scoring rate
// gradually takes over from par. From there we estimate what it will add with
// the balls and wickets it has left (pushing a little harder when the asking
// rate climbs and it has wickets to spare), and treat the outcome as normally
// distributed around that estimate. No historical data needed, so it works the
// same for a 3-over garden game and a 20-over match.
//
// Spreads were set from real 10–12 over matches: runs per ball vary by about
// 1.9x the scoring rate (lots of dots, lots of sixes, overs come in streaks).

export interface ChaseSituation {
  target: number;
  /** Runs scored so far by the chasing side. */
  runs: number;
  wickets: number;
  legalBalls: number;
  maxBalls: number;
  maxWickets: number;
  /** Runs per ball a side usually scores in this format; defaults by innings length. */
  typicalRate?: number;
}

/** How much the typical rate pulls the expected chase rate away from the target's par. */
const TYPICAL_WEIGHT = 0.3;

/**
 * Usual runs per ball: 1.3 (7.8 an over, measured from real 10–12 over matches)
 * up to 20 overs, easing to 1.0 for 50-over innings where sides pace themselves.
 */
export function typicalRunRate(maxBalls: number) {
  const long = Math.min(1, Math.max(0, (maxBalls - 120) / 180));
  return 1.3 - 0.3 * long;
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

  // Runs per ball the first innings managed (floored so tiny targets still behave),
  // pulled a little toward what sides usually score.
  const par = Math.max(s.target / s.maxBalls, 0.5);
  const typical = s.typicalRate ?? typicalRunRate(s.maxBalls);
  const startRate = par * (1 - TYPICAL_WEIGHT) + typical * TYPICAL_WEIGHT;
  // Lean on how the chase is actually going, more so the longer it has gone.
  const seen = s.legalBalls / (s.legalBalls + s.maxBalls);
  const base = s.legalBalls ? startRate * (1 - seen) + (s.runs / s.legalBalls) * seen : startRate;
  const resources = wicketsLeft / s.maxWickets;
  // With wickets in hand a side goes after a rising asking rate (up to double its pace).
  const asking = need / ballsLeft;
  const pushed = base + Math.min(Math.max(asking - base, 0), base) * 0.15 * resources;
  // Losing the last few wickets slows the scoring; the first few barely matter.
  const rate = pushed * Math.min(1, 0.7 + 0.48 * resources);
  // A side rarely bats out its overs on its last wickets: cap the balls it can
  // expect to survive at 1.5x the "fair share" per wicket.
  const ballsPerWicket = Math.max(6, (s.maxBalls / s.maxWickets) * 1.5);
  const effBalls = Math.min(ballsLeft, wicketsLeft * ballsPerWicket);

  const expected = rate * effBalls;
  // Ball-to-ball luck, plus not knowing how good this batting side really is
  // (which shrinks as we see more of the chase).
  const luck = 1.9 * startRate;
  const skill = 0.1 * startRate * effBalls;
  const sd = Math.sqrt(luck * luck * effBalls + skill * skill * (1 - seen));
  // need - 0.5: reaching need - 1 is a tie (half a win).
  return normalCdf((expected - (need - 0.5)) / sd);
}

/** Win probability as a whole percentage, clamped to 1..99 unless the result is decided. */
export function winPercent(p: number) {
  if (p >= 1) return 100;
  if (p <= 0) return 0;
  return Math.min(99, Math.max(1, Math.round(p * 100)));
}
