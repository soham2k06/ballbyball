import {
  abbreviateName,
  battingLine,
  battingOrder,
  bowlingLine,
  dismissalText,
  fallOfWickets,
  isRetirement,
  oversStr,
  type InningsState,
} from "@/lib/scoring";
import type { PlayerSimplified } from "@/types";

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type NameOf = (id: string) => string;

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

  return (
    <>
      <Table>
        {!!yetToBat.length && (
          <TableCaption className="mt-8 border-t py-2 font-bold uppercase">Yet to bat</TableCaption>
        )}
        <TableHeader>
          <TableRow>
            <TableHead className="text-left">Batting</TableHead>
            <TableHead>R</TableHead>
            <TableHead>B</TableHead>
            <TableHead>4s</TableHead>
            <TableHead>6s</TableHead>
            <TableHead>S/R</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {order.map((id) => {
            const line = battingLine(innings.balls, id);
            const last = lastEntry(id);
            const retired = !line.isOut && !!last && isRetirement(last) && last.wicket!.playerOutId === id;
            const d = line.dismissal;
            return (
              <TableRow key={id}>
                <TableCell className="text-left font-semibold">
                  <p>
                    {nameOf(id)} {!line.isOut && !retired && "*"}
                  </p>
                  {(d || retired) && (
                    <span className="mt-0.5 text-[13px] text-muted-foreground">
                      {d
                        ? dismissalText(d.wicket.kind, nameOf(d.bowlerId), d.wicket.fielderId ? nameOf(d.wicket.fielderId) : null)
                        : "retired hurt"}
                    </span>
                  )}
                </TableCell>
                <TableCell>{line.runs}</TableCell>
                <TableCell>{line.balls}</TableCell>
                <TableCell>{line.fours}</TableCell>
                <TableCell>{line.sixes}</TableCell>
                <TableCell>{line.strikeRate}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <ul className="flex flex-wrap divide-x-2">
        {yetToBat.map((p) => (
          <li key={p.id} className="my-0.5 px-2 text-sm">
            {p.name}
          </li>
        ))}
      </ul>
      <div className="sticky bottom-0.5 flex justify-between bg-muted p-2">
        <span>
          {innings.runs}/{innings.wickets} ({oversStr(innings.legalBalls)})
        </span>
        <span>
          Extras: {innings.extras.total}
          {!!innings.extras.total && (
            <span className="text-muted-foreground">
              {" "}
              (wd {innings.extras.wides}, nb {innings.extras.noBalls}, b {innings.extras.byes})
            </span>
          )}
        </span>
      </div>
    </>
  );
}

export function BowlingCard({ innings, nameOf }: { innings: InningsState; nameOf: NameOf }) {
  const bowlers: string[] = [];
  for (const b of innings.balls)
    if (!isRetirement(b) && !bowlers.includes(b.bowlerId)) bowlers.push(b.bowlerId);
  const fow = fallOfWickets(innings.balls);

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="text-left">Bowling</TableHead>
            <TableHead>O</TableHead>
            <TableHead>M</TableHead>
            <TableHead>W</TableHead>
            <TableHead>R</TableHead>
            <TableHead>Econ</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {bowlers.map((id) => {
            const line = bowlingLine(innings.balls, id);
            return (
              <TableRow key={id}>
                <TableCell className="text-left font-semibold">{nameOf(id)}</TableCell>
                <TableCell>{oversStr(line.balls)}</TableCell>
                <TableCell>{line.maidens}</TableCell>
                <TableCell>{line.wickets}</TableCell>
                <TableCell>{line.runs}</TableCell>
                <TableCell>{line.economy}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {!!fow.length && (
        <div>
          <h6 className="mt-8 border-t px-2 py-2 text-center text-sm font-bold uppercase text-muted-foreground">
            Fall of wickets
          </h6>
          <ul className="flex flex-wrap divide-x-2">
            {fow.map((w) => (
              <li key={w.wicketNo} className="my-1 px-2 text-sm">
                {w.score}/{w.wicketNo}{" "}
                <span className="text-muted-foreground">
                  ({abbreviateName(nameOf(w.playerOutId))}, {oversStr(w.legalBalls, true)} ov)
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
