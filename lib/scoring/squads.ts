// Who played for each side of a match. Teams change from week to week, and even
// during a game, so a match keeps its own squads instead of following its teams.

import { battingIndex } from "./engine";
import type { Ball, Lineup } from "./types";

/** Everyone the ball log has on each side, in order of appearance. */
export function playedFor(balls: readonly Ball[]): [string[], string[]] {
  const sides = [new Set<string>(), new Set<string>()] as const;
  for (const b of balls) {
    const batting = battingIndex(b.innings);
    for (const id of [b.batsmanId, b.nonStrikerId, b.wicket?.playerOutId]) if (id) sides[batting].add(id);
    for (const id of [b.bowlerId, b.wicket?.fielderId]) if (id) sides[1 - batting].add(id);
  }
  return [[...sides[0]], [...sides[1]]];
}

const union = (...lists: readonly string[][]) => [...new Set(lists.flat())];

/**
 * The squads of a match, teams[0] batting first. Anyone in the ball log is always
 * in, so nobody's runs or wickets are ever left without a name.
 *
 * Matches from before squads were kept fall back to the team as it is now. Once
 * such a match is over, people who only joined the team later are taken out again:
 * whoever played for the other side, and one stand-in for each player put back.
 */
export function matchSquads(match: {
  sides: readonly { saved: string[]; roster: string[] }[];
  balls: readonly Ball[];
  hasEnded: boolean;
  allowSharedPlayers?: boolean | null;
}): string[][] {
  const played = playedFor(match.balls);
  return match.sides.map(({ saved, roster }, i) => {
    const own = played[i] ?? [];
    if (saved.length) return union(saved, own);
    if (!match.hasEnded || !match.balls.length) return union(roster, own);

    const other = played[1 - i] ?? [];
    const here = match.allowSharedPlayers
      ? roster
      : roster.filter((id) => own.includes(id) || !other.includes(id));
    const squad = union(here, own);
    let extra = squad.length - Math.max(roster.length, own.length);
    return squad
      .reverse()
      .filter((id) => own.includes(id) || extra-- <= 0)
      .reverse();
  });
}

/** Who has to stay on a side: whoever has played for it, or is out there for it now. */
export function heldTo(side: number, balls: readonly Ball[], lineup: Lineup | null | undefined, innings: number): string[] {
  const out = battingIndex(innings) === side ? [lineup?.strikerId, lineup?.nonStrikerId] : [lineup?.bowlerId];
  return union(playedFor(balls)[side] ?? [], out.filter((id): id is string => !!id));
}
