/**
 * The apps' scoring engine: Kotlin from the ballbyball-apps repo, compiled to
 * JavaScript. The apps expect its answers, which are shaped differently from
 * those of lib/scoring. Never edit ./engine: run `npm run engine` in the apps'
 * backend and copy its engine folder here.
 */
import type { Ball, MatchSetup } from "@/lib/scoring";

import { Engine as KotlinEngine } from "./engine/ballbyball-shared.mjs";

const engine = KotlinEngine.getInstance();
const json = JSON.stringify;

export interface SavedMatch {
  id: string;
  name: string;
  createdAt: string;
  hasEnded: boolean;
  setup: MatchSetup;
  balls: Ball[];
  names: Record<string, string>;
}

/** Every answer is a JSON string, sent on as it is. */
export const appEngine = {
  records: (matches: SavedMatch[]) => engine.records(json(matches)),
  highlights: (matches: SavedMatch[], limit: number) =>
    engine.highlights(json(matches), limit),
  bests: (matches: SavedMatch[], except: string) =>
    engine.bests(json(matches), except),
  caps: (matches: SavedMatch[]) => engine.caps(json(matches), undefined),
  profile: (playerId: string, matches: SavedMatch[]) =>
    engine.profile(playerId, json(matches)),
  awards: (
    playerId: string,
    periods: { period: string; matches: SavedMatch[] }[],
  ) => engine.awards(playerId, json(periods)),
  pairs: (balls: Ball[]) => engine.pairs(json(balls)),
  rivalries: (
    balls: (Ball & { matchId: string })[],
    names: Record<string, string>,
  ) => engine.rivalries(json(balls), json(names)),
};
