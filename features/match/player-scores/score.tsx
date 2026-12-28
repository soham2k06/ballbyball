import { Fragment } from "react";

import {
  abbreviateName,
  battingLine,
  battingOrder,
  bowlingLine,
  dismissalParts,
  fallOfWickets,
  isRetirement,
  oversStr,
  partnerships,
  type InningsState,
  type Partnership,
  type Wicket,
} from "@/lib/scoring";
import { cn } from "@/lib/utils";
import type { PlayerSimplified } from "@/types";

import CapBadge from "@/components/cap-badge";

import { PlayerName } from "@/features/players/profile/player-profile";

type NameOf = (id: string) => string;

/** Name column takes the rest; numbers are narrow, right-aligned and tabular. */
const NUM = "w-9 px-1 text-right tabular-nums sm:w-14";
const NUM_WIDE = "w-14 px-1 text-right tabular-nums sm:w-16";

function SectionHead({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="px-3 pb-1 pt-4 text-xs font-bold uppercase tracking-wide text-muted-foreground">
      {children}
    </h3>
  );
}

export function InningsHeader({ innings }: { innings: InningsState }) {
  return (
    <div className="flex items-end justify-between gap-3 rounded-xl bg-primary/5 px-3 py-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{innings.battingTeam.name}</p>
        <p className="text-xs text-muted-foreground">
          Run rate {innings.runRate.toFixed(2)}
        </p>
      </div>
      <p className="shrink-0 tabular-nums">
        <span className="text-2xl font-bold">
          {innings.runs}/{innings.wickets}
        </span>{" "}
        <span className="text-sm text-muted-foreground">({oversStr(innings.legalBalls)} ov)</span>
      </p>
    </div>
  );
}

/** How they got out, with the bowler's and fielder's names opening their profiles. */
function Dismissal({
  wicket,
  bowlerId,
  nameOf,
}: {
  wicket: Pick<Wicket, "kind" | "fielderId">;
  bowlerId: string;
  nameOf: NameOf;
}) {
  const ids = { bowler: bowlerId, fielder: wicket.fielderId };
  return dismissalParts(wicket.kind, !!wicket.fielderId).map((part, i) => {
    if (typeof part === "string") return part;
    const id = ids[part.who]!;
    return <PlayerName key={i} id={id} name={nameOf(id)} />;
  });
}

export function BattingCard({
  innings,
  nameOf,
  players,
}: {
  innings: InningsState;
  nameOf: NameOf;
  /** Batting side roster (for "yet to bat"). */
  players: PlayerSimplified[];
}) {
  const order = battingOrder(innings.balls);
  const yetToBat = players.filter((p) => !order.includes(p.id));
  // A retirement counts only if the player didn't come back afterwards.
  const lastEntry = (id: string) =>
    [...innings.balls].reverse().find(
      (b) => b.batsmanId === id || b.nonStrikerId === id || b.wicket?.playerOutId === id,
    );
  const { extras } = innings;

  return (
    <section aria-label="Batting">
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="border-b text-xs text-muted-foreground">
            <th className="px-3 py-2 text-left font-medium">Batter</th>
            <th className={cn(NUM, "font-medium")}>R</th>
            <th className={cn(NUM, "font-medium")}>B</th>
            <th className={cn(NUM, "font-medium")}>4s</th>
            <th className={cn(NUM, "font-medium")}>6s</th>
            <th className={cn(NUM_WIDE, "pr-3 font-medium")}>SR</th>
          </tr>
        </thead>
        <tbody>
          {order.map((id) => {
            const line = battingLine(innings.balls, id);
            const last = lastEntry(id);
            const retired =
              !line.isOut && !!last && isRetirement(last) && last.wicket!.playerOutId === id;
            const notOut = !line.isOut && !retired;
            const d = line.dismissal;
            return (
              <tr key={id} className="border-b align-middle last:border-0">
                <td className="px-3 py-2">
                  <p className={cn("truncate font-medium", notOut && "text-primary")}>
                    <PlayerName id={id} name={nameOf(id)} />
                    {notOut && "*"}
                    <CapBadge playerId={id} className="ml-1" />
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {d
                      ? <Dismissal wicket={d.wicket} bowlerId={d.bowlerId} nameOf={nameOf} />
                      : retired
                        ? "retired hurt"
                        : "not out"}
                  </p>
                </td>
                <td className={cn(NUM, "py-2 font-bold")}>{line.runs}</td>
                <td className={cn(NUM, "py-2 text-muted-foreground")}>{line.balls}</td>
                <td className={cn(NUM, "py-2")}>{line.fours}</td>
                <td className={cn(NUM, "py-2")}>{line.sixes}</td>
                <td className={cn(NUM_WIDE, "py-2 pr-3 text-muted-foreground")}>{line.strikeRate}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="mt-1 divide-y border-y text-sm">
        <div className="flex items-baseline justify-between gap-2 px-3 py-2">
          <span className="text-muted-foreground">Extras</span>
          <span className="tabular-nums">
            <span className="font-semibold">{extras.total}</span>
            {!!extras.total && (
              <span className="text-xs text-muted-foreground">
                {" "}
                (wd {extras.wides}, nb {extras.noBalls}, b {extras.byes})
              </span>
            )}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2 bg-muted/50 px-3 py-2">
          <span className="font-semibold">Total</span>
          <span className="tabular-nums">
            <span className="font-bold">
              {innings.runs}/{innings.wickets}
            </span>{" "}
            <span className="text-xs text-muted-foreground">
              ({oversStr(innings.legalBalls)} ov, RR {innings.runRate.toFixed(2)})
            </span>
          </span>
        </div>
      </div>

      {!!yetToBat.length && (
        <div className="px-3 pt-3 text-sm">
          <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Yet to bat:{" "}
          </span>
          {yetToBat.map((p, i) => (
            <Fragment key={p.id}>
              {i > 0 && ", "}
              <PlayerName id={p.id} name={p.name} className="py-1.5" />
            </Fragment>
          ))}
        </div>
      )}
    </section>
  );
}

export function BowlingCard({ innings, nameOf }: { innings: InningsState; nameOf: NameOf }) {
  const bowlers: string[] = [];
  for (const b of innings.balls)
    if (!isRetirement(b) && !bowlers.includes(b.bowlerId)) bowlers.push(b.bowlerId);
  const fow = fallOfWickets(innings.balls);

  return (
    <section aria-label="Bowling" className="pt-3">
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="border-b text-xs text-muted-foreground">
            <th className="px-3 py-2 text-left font-medium">Bowler</th>
            <th className={cn(NUM, "font-medium")}>O</th>
            <th className={cn(NUM, "font-medium")}>M</th>
            <th className={cn(NUM, "font-medium")}>R</th>
            <th className={cn(NUM, "font-medium")}>W</th>
            <th className={cn(NUM_WIDE, "pr-3 font-medium")}>Econ</th>
          </tr>
        </thead>
        <tbody>
          {bowlers.map((id) => {
            const line = bowlingLine(innings.balls, id);
            return (
              <tr key={id} className="border-b last:border-0">
                <td className="truncate px-3 py-2.5 font-medium">
                  <PlayerName id={id} name={nameOf(id)} />
                  <CapBadge playerId={id} className="ml-1" />
                </td>
                <td className={cn(NUM, "py-2.5")}>{oversStr(line.balls)}</td>
                <td className={cn(NUM, "py-2.5 text-muted-foreground")}>{line.maidens}</td>
                <td className={cn(NUM, "py-2.5")}>{line.runs}</td>
                <td className={cn(NUM, "py-2.5 font-bold")}>{line.wickets}</td>
                <td className={cn(NUM_WIDE, "py-2.5 pr-3 text-muted-foreground")}>{line.economy}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {!!fow.length && (
        <>
          <SectionHead>Fall of wickets</SectionHead>
          <ul className="flex flex-wrap gap-1.5 px-3 pb-2">
            {fow.map((w) => (
              <li
                key={w.wicketNo}
                className="rounded-md border bg-card px-2 py-1 text-xs tabular-nums"
              >
                <span className="font-semibold">
                  {w.score}/{w.wicketNo}
                </span>{" "}
                <span className="text-muted-foreground">
                  <PlayerName id={w.playerOutId} name={nameOf(w.playerOutId)}>
                    {abbreviateName(nameOf(w.playerOutId))}
                  </PlayerName>
                  , {oversStr(w.legalBalls, true)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
};

function PartnerShare({
  batter,
  nameOf,
  align,
}: {
  batter: Partnership["batters"][number] | undefined;
  nameOf: NameOf;
  align: "left" | "right";
}) {
  if (!batter) return <div />;
  return (
    <div className={cn("min-w-0", align === "right" && "text-right")}>
      <p className="truncate font-medium">
        <PlayerName id={batter.id} name={nameOf(batter.id)} />
      </p>
      <p className="text-xs tabular-nums text-muted-foreground">
        <span className="font-semibold text-foreground">{batter.runs}</span> ({batter.balls})
      </p>
    </div>
  );
}

export function PartnershipsCard({ innings, nameOf }: { innings: InningsState; nameOf: NameOf }) {
  const stands = partnerships(innings.balls);
  if (!stands.length) return null;

  return (
    <section>
      <SectionHead>Partnerships</SectionHead>
      <ul className="divide-y border-y text-sm">
        {stands.map((p, i) => {
          const [left, right] = p.batters;
          const pct = (n: number) => (p.runs ? (n / p.runs) * 100 : 0);
          return (
            <li key={i} className="px-3 py-2.5">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {ordinal(p.wicketNo)} wicket
                {p.unbroken && <span className="ml-1.5 normal-case text-primary">unbroken</span>}
              </p>
              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <PartnerShare batter={left} nameOf={nameOf} align="left" />
                <div className="text-center tabular-nums">
                  <p>
                    <span className="font-bold">{p.runs}</span>{" "}
                    <span className="text-xs text-muted-foreground">({p.balls})</span>
                  </p>
                  <p className="text-[11px] text-muted-foreground">Extras {p.extras}</p>
                </div>
                <PartnerShare batter={right} nameOf={nameOf} align="right" />
              </div>
              <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="bg-primary" style={{ width: `${pct(left?.runs ?? 0)}%` }} />
                <div className="bg-muted-foreground/40" style={{ width: `${pct(p.extras)}%` }} />
                <div className="bg-primary/45" style={{ width: `${pct(right?.runs ?? 0)}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
