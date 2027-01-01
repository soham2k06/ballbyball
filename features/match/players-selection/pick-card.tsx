import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";

import { padBarClass } from "@/features/match/score-buttons/styles";

import PlayerRow from "./player-row";
import { byAvailability, type PlayerOption } from "./select-batsman";

interface PickCardProps {
  title: string;
  /** Who's picking, and for what, e.g. "Thunder Strikers · Over 3". */
  subtitle: string;
  players: PlayerOption[];
  /** How many players to pick (1 or 2). One is picked with a single tap. */
  count: number;
  /** Labels for the picks, in order (e.g. ["Striker", "Non-striker"]). */
  positions?: string[];
  picked?: string[];
  /** With `count` 1, the pick itself. With more, every change, and a `PickBar` confirms them. */
  // eslint-disable-next-line no-unused-vars
  onPick: (playerIds: string[]) => void;
}

const NONE: string[] = [];

/**
 * Picks who bats or bowls next, in the page under the score so the score stays in
 * view.
 */
function PickCard({ title, subtitle, players, count, positions, picked = NONE, onPick }: PickCardProps) {
  const missing = count - picked.length;

  function toggle(id: string) {
    if (count === 1) return onPick([id]);
    if (picked.includes(id)) onPick(picked.filter((x) => x !== id));
    else if (missing > 0) onPick([...picked, id]);
  }

  return (
    <section aria-label={title} className="bleed surface p-4">
      <h2 className="text-lg font-bold leading-tight">{title}</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {subtitle}
        {count > 1 && " · Whoever you tap first faces the first ball"}
      </p>
      <ul className={cn("mt-3 grid gap-2", players.length > 5 && "sm:grid-cols-2")}>
        {byAvailability(players).map((p) => {
          const index = picked.indexOf(p.id);
          const isPicked = index !== -1;
          return (
            <li key={p.id} className="min-w-0">
              <PlayerRow
                playerId={p.id}
                name={p.name}
                detail={p.detail}
                insight={p.insight}
                selected={isPicked}
                badge={index + 1}
                disabled={p.disabled || (!isPicked && count > 1 && missing === 0)}
                tag={isPicked ? positions?.[index] : p.note}
                tagTone={isPicked ? "selected" : p.warn ? "warn" : "default"}
                onClick={() => toggle(p.id)}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Confirms the picks. It takes the scoring pad's place, so it's in reach however long the list is. */
export function PickBar({ missing, onConfirm }: { missing: number; onConfirm: () => void }) {
  return (
    <div className={padBarClass}>
      <div className="mx-auto w-full max-w-2xl">
        <Button className="h-12 w-full font-semibold" disabled={missing > 0} onClick={onConfirm}>
          {missing > 0 ? `Pick ${missing} more` : "Start batting"}
        </Button>
      </div>
    </div>
  );
}

export default PickCard;
