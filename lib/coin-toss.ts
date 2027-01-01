/** How long the coin is in the air, and how long it then lies there showing who it chose. Same as the apps. */
export const TOSS_MS = 1900;
export const TOSS_REST_MS = 900;

/** The part of the toss after which the coin is back on the ground. */
const LANDS = 0.82;
const SPINS = 5;

export interface CoinPose {
  /** Degrees around the horizontal axis, 0 facing us. */
  tilt: number;
  /** 0 on the ground, 1 at the top. */
  height: number;
  /** Whether the first team's side shows. */
  firstUp: boolean;
}

/** Where the coin is at `progress` (0 to 1). It spins on the way up and down, then bounces once with its side already decided. */
export function coinAt(progress: number, firstWins: boolean): CoinPose {
  const p = Math.min(Math.max(progress, 0), 1);
  const air = Math.min(p / LANDS, 1);
  const angle = air * (SPINS * 360 + (firstWins ? 0 : 180));
  const halves = Math.round(angle / 180);
  const bounce = Math.max(p - LANDS, 0) / (1 - LANDS);
  return {
    tilt: angle - halves * 180,
    height: 4 * air * (1 - air) + 0.12 * 4 * bounce * (1 - bounce),
    firstUp: halves % 2 === 0,
  };
}
