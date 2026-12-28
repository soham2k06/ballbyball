import type { WicketKind } from "./types";

/** "Royal Challengers" -> "RC", "Tigers" -> "Tig". */
export function abbreviateEntity(input: string) {
  const words = input
    .trim()
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length <= 1) return input.trim().substring(0, 3);
  return words.map((w) => w[0]).join("");
}

type Credited = "bowler" | "fielder";

/**
 * Scorecard dismissal, with the players left as placeholders so the scorecard can
 * make their names tappable: ["c ", {who: "fielder"}, " b ", {who: "bowler"}].
 */
export function dismissalParts(kind: WicketKind, hasFielder: boolean): (string | { who: Credited })[] {
  const bowler = { who: "bowler" } as const;
  const fielder = hasFielder ? ({ who: "fielder" } as const) : "?";
  switch (kind) {
    case "BOWLED":
      return ["b ", bowler];
    case "LBW":
      return ["lbw b ", bowler];
    case "CAUGHT":
      return ["c ", fielder, " b ", bowler];
    case "CAUGHT_AND_BOWLED":
      return ["c & b ", bowler];
    case "RUN_OUT":
      return hasFielder ? ["run out (", fielder, ")"] : ["run out"];
    case "STUMPED":
      return ["st ", fielder, " b ", bowler];
    case "HIT_WICKET":
      return ["hit wkt b ", bowler];
    case "RETIRED_HURT":
      return ["retired hurt"];
  }
}

/** Scorecard dismissal text, e.g. "c Rahul b Amit", "run out (Rahul)", "lbw b Amit". */
export function dismissalText(kind: WicketKind, bowler: string, fielder?: string | null) {
  const names = { bowler, fielder };
  return dismissalParts(kind, !!fielder)
    .map((p) => (typeof p === "string" ? p : names[p.who]))
    .join("");
}

/** Order in which players came out to bat in an innings. */
export function battingOrder(
  inningsBalls: { batsmanId: string; nonStrikerId?: string | null; wicket?: { playerOutId: string } | null }[],
) {
  const seen: string[] = [];
  const add = (id?: string | null) => {
    if (id && !seen.includes(id)) seen.push(id);
  };
  for (const b of inningsBalls) {
    add(b.batsmanId);
    add(b.nonStrikerId);
    add(b.wicket?.playerOutId);
  }
  return seen;
}

/** "Rohit Gurunath Sharma" -> "R. Sharma". */
export function abbreviateName(fullName: string) {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0][0]}. ${parts[parts.length - 1]}`;
}
