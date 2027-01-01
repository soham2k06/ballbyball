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

import { HEAD_ROW, NUM, NUM_LAST, ROW_1, ROW_2 } from "@/features/match/details/layout";
import SectionCard from "@/features/match/details/section-card";
import { PlayerName } from "@/features/players/profile/player-profile";

type NameOf = (id: string) => string;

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
    [...innings.balls]
      .reverse()
      .find((b) => b.batsmanId === id || b.nonStrikerId === id || b.wicket?.playerOutId === id);
  const { extras } = innings;

  return (
    <section aria-label="Batting">
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className={cn(HEAD_ROW, "border-b")}>
            <th className="px-4 text-left font-normal">Batter</th>
            <th className={NUM}>R</th>
            <th className={NUM}>B</th>
            <th className={NUM}>4s</th>
            <th className={NUM}>6s</th>
            <th className={NUM_LAST}>SR</th>
          </tr>
        </thead>
        <tbody>
          {order.map((id) => {
            const line = battingLine(innings.balls, id);
            const last = lastEntry(id);
            const retired = !line.isOut && !!last && isRetirement(last) && last.wicket!.playerOutId === id;
            const notOut = !line.isOut && !retired;
            const d = line.dismissal;
            return (
              <tr key={id} className={cn(ROW_2, "border-b")}>
                <td className="px-4">
                  <p className={cn("truncate font-medium", notOut && "text-primary")}>
                    <PlayerName id={id} name={nameOf(id)} />
                    {notOut && "*"}
                    <CapBadge playerId={id} className="ml-1" />
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {d ? (
                      <Dismissal wicket={d.wicket} bowlerId={d.bowlerId} nameOf={nameOf} />
                    ) : retired ? (
                      "retired hurt"
                    ) : (
                      "not out"
                    )}
                  </p>
                </td>
                <td className={cn(NUM, "font-bold")}>{line.runs}</td>
                <td className={cn(NUM, "text-muted-foreground")}>{line.balls}</td>
                <td className={NUM}>{line.fours}</td>
                <td className={NUM}>{line.sixes}</td>
                <td className={cn(NUM_LAST, "text-muted-foreground")}>{line.strikeRate}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="divide-y text-sm">
        <div className={cn(ROW_1, "flex items-center justify-between gap-3 px-4")}>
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
        <div className={cn(ROW_1, "flex items-center justify-between gap-3 bg-muted/50 px-4")}>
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
        {!!yetToBat.length && (
          <p className="px-4 py-3 leading-5">
            <span className="mr-2 text-muted-foreground">Yet to bat</span>
            {yetToBat.map((p, i) => (
              <Fragment key={p.id}>
                {i > 0 && ", "}
                <PlayerName id={p.id} name={p.name} className="py-1.5" />
              </Fragment>
            ))}
          </p>
        )}
      </div>
    </section>
  );
}

export function BowlingCard({ innings, nameOf }: { innings: InningsState; nameOf: NameOf }) {
  const bowlers: string[] = [];
  for (const b of innings.balls) if (!isRetirement(b) && !bowlers.includes(b.bowlerId)) bowlers.push(b.bowlerId);

  return (
    <section aria-label="Bowling">
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className={cn(HEAD_ROW, "border-b")}>
            <th className="px-4 text-left font-normal">Bowler</th>
            <th className={NUM}>O</th>
            <th className={NUM}>M</th>
            <th className={NUM}>R</th>
            <th className={NUM}>W</th>
            <th className={NUM_LAST}>Econ</th>
          </tr>
        </thead>
        <tbody>
          {bowlers.map((id) => {
            const line = bowlingLine(innings.balls, id);
            return (
              <tr key={id} className={cn(ROW_1, "border-b last:border-0")}>
                <td className="truncate px-4 font-medium">
                  <PlayerName id={id} name={nameOf(id)} />
                  <CapBadge playerId={id} className="ml-1" />
                </td>
                <td className={NUM}>{oversStr(line.balls)}</td>
                <td className={cn(NUM, "text-muted-foreground")}>{line.maidens}</td>
                <td className={NUM}>{line.runs}</td>
                <td className={cn(NUM, "font-bold")}>{line.wickets}</td>
                <td className={cn(NUM_LAST, "text-muted-foreground")}>{line.economy}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

export function FallOfWickets({ innings, nameOf }: { innings: InningsState; nameOf: NameOf }) {
  const falls = fallOfWickets(innings.balls);
  if (!falls.length) return null;

  return (
    <SectionCard title="Fall of wickets">
      <ul className="flex flex-wrap gap-2 px-4 py-3">
        {falls.map((w) => (
          <li
            key={w.wicketNo}
            className="flex h-8 items-center gap-1.5 rounded-full bg-muted px-3 text-xs tabular-nums"
          >
            <span className="font-semibold">
              {w.score}/{w.wicketNo}
            </span>
            <span className="text-muted-foreground">
              <PlayerName id={w.playerOutId} name={nameOf(w.playerOutId)}>
                {abbreviateName(nameOf(w.playerOutId))}
              </PlayerName>
              , {oversStr(w.legalBalls, true)}
            </span>
          </li>
        ))}
      </ul>
    </SectionCard>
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
    <SectionCard title="Partnerships">
      <ul className="divide-y text-sm">
        {stands.map((p, i) => {
          const [left, right] = p.batters;
          const pct = (n: number) => (p.runs ? (n / p.runs) * 100 : 0);
          return (
            <li key={i} className="px-4 py-3">
              <p className="mb-1 text-xs text-muted-foreground">
                {ordinal(p.wicketNo)} wicket
                {p.unbroken && <span className="ml-1.5 font-medium text-primary">unbroken</span>}
              </p>
              <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
                <PartnerShare batter={left} nameOf={nameOf} align="left" />
                <div className="text-center tabular-nums">
                  <p>
                    <span className="font-bold">{p.runs}</span>{" "}
                    <span className="text-xs text-muted-foreground">({p.balls})</span>
                  </p>
                  <p className="text-xs text-muted-foreground">Extras {p.extras}</p>
                </div>
                <PartnerShare batter={right} nameOf={nameOf} align="right" />
              </div>
              <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="bg-primary" style={{ width: `${pct(left?.runs ?? 0)}%` }} />
                <div className="bg-muted-foreground/40" style={{ width: `${pct(p.extras)}%` }} />
                <div className="bg-primary/45" style={{ width: `${pct(right?.runs ?? 0)}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
}
