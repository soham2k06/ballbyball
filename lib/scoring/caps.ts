// Orange cap (most runs) and purple cap (most wickets) across a user's matches.

import { careerBatting, careerBowling, type RecordBall } from "./career";
import type { Milestone } from "./milestones";
import type { Ball } from "./types";

export type CapKind = "orange" | "purple";

export interface CapHolders {
  orange: { id: string; runs: number; strikeRate: number } | null;
  purple: { id: string; wickets: number; economy: number } | null;
}

/** Caps a player holds, orange first. */
export function capsOf(holders: CapHolders, playerId: string): CapKind[] {
  return [
    ...(holders.orange?.id === playerId ? (["orange"] as const) : []),
    ...(holders.purple?.id === playerId ? (["purple"] as const) : []),
  ];
}

interface CapRecord {
  id: string;
  batBalls: RecordBall[];
  bowlBalls: RecordBall[];
}

/**
 * Current cap holders. With `live`, that match's saved balls are swapped for the
 * ones on screen, so a cap can change hands ball by ball.
 * Ties go to the better strike rate (orange) or economy (purple).
 */
export function capHolders(records: CapRecord[], live?: { matchId: string; balls: Ball[] }): CapHolders {
  const bat = new Map<string, RecordBall[]>();
  const bowl = new Map<string, RecordBall[]>();
  const push = (m: Map<string, RecordBall[]>, id: string, b: RecordBall) => {
    if (!m.has(id)) m.set(id, []);
    m.get(id)!.push(b);
  };
  for (const r of records) {
    for (const b of r.batBalls) if (b.matchId !== live?.matchId) push(bat, r.id, b);
    for (const b of r.bowlBalls) if (b.matchId !== live?.matchId) push(bowl, r.id, b);
  }
  if (live)
    for (const b of live.balls) {
      const rb: RecordBall = { ...b, matchId: live.matchId };
      push(bat, b.batsmanId, rb);
      const out = b.wicket?.playerOutId;
      if (out && out !== b.batsmanId) push(bat, out, rb);
      push(bowl, b.bowlerId, rb);
    }

  let orange: CapHolders["orange"] = null;
  for (const [id, balls] of bat) {
    const c = careerBatting(id, balls);
    if (c.runs > 0 && (!orange || c.runs > orange.runs || (c.runs === orange.runs && c.strikeRate > orange.strikeRate)))
      orange = { id, runs: c.runs, strikeRate: c.strikeRate };
  }
  let purple: CapHolders["purple"] = null;
  for (const [id, balls] of bowl) {
    const c = careerBowling(id, balls);
    if (c.wickets > 0 && (!purple || c.wickets > purple.wickets || (c.wickets === purple.wickets && c.economy < purple.economy)))
      purple = { id, wickets: c.wickets, economy: c.economy };
  }
  return { orange, purple };
}

/**
 * "Rahul takes the orange cap" milestones for caps that changed hands between two balls.
 * `period` ends "Most runs ...", for caps that don't count every match.
 */
export function capChanges(
  before: CapHolders,
  after: CapHolders,
  nameOf: (id: string) => string,
  period = "ever",
): Milestone[] {
  const out: Milestone[] = [];
  const { orange, purple } = after;
  if (orange && orange.id !== before.orange?.id)
    out.push({
      kind: "orange-cap",
      priority: 70,
      emoji: "🧢",
      title: `${nameOf(orange.id)} takes the orange cap`,
      description: `Most runs ${period}: ${orange.runs}${before.orange ? `, passing ${nameOf(before.orange.id)}` : ""}`,
      tone: "celebrate",
    });
  if (purple && purple.id !== before.purple?.id)
    out.push({
      kind: "purple-cap",
      priority: 70,
      emoji: "🧢",
      title: `${nameOf(purple.id)} takes the purple cap`,
      description: `Most wickets ${period}: ${purple.wickets}${before.purple ? `, passing ${nameOf(before.purple.id)}` : ""}`,
      tone: "celebrate",
    });
  return out;
}
