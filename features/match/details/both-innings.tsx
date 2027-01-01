import type { ReactNode } from "react";

import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { useSwipeSelect } from "@/lib/hooks/use-swipe";
import { oversStr, type InningsState, type MatchState } from "@/lib/scoring";
import { cn } from "@/lib/utils";

import SectionCard from "./section-card";
import { segmentClass, segmentsClass } from "@/components/ui/segments";

const score = (inn: InningsState) =>
  inn.balls.length
    ? `${inn.runs}/${inn.wickets} (${oversStr(inn.legalBalls)})`
    : "Yet to bat";

/**
 * Shows something for each innings: side by side on desktop, and one at a time
 * with a switch (or a swipe) on smaller screens.
 */
function BothInnings({
  state,
  selected,
  onSelect,
  card = true,
  children,
}: {
  state: MatchState;
  /** Innings shown on small screens. Kept by the page, so it carries over between tabs. */
  selected: 0 | 1;
  onSelect: (innings: 0 | 1) => void;
  /** Wrap each innings in a card. Off for content that's made of cards itself. */
  card?: boolean;
  children: (innings: InningsState) => ReactNode;
}) {
  const wide = useMediaQuery("(min-width: 1024px)");
  const swipe = useSwipeSelect<0 | 1>([0, 1], selected, onSelect);

  const content = (inn: InningsState) =>
    inn.balls.length ? (
      children(inn)
    ) : (
      <p className={cn("px-4 py-12 text-center text-sm text-muted-foreground", !card && "bleed surface")}>
        {inn.battingTeam.name} haven&apos;t batted yet.
      </p>
    );

  if (wide)
    return (
      <div className="grid grid-cols-2 items-start gap-3">
        {state.innings.map((inn) =>
          card ? (
            <SectionCard
              key={inn.index}
              title={inn.battingTeam.name}
              aside={<span className="font-semibold">{score(inn)}</span>}
            >
              {content(inn)}
            </SectionCard>
          ) : (
            <section key={inn.index} className="min-w-0 space-y-3">
              <h2 className="flex items-baseline justify-between gap-3 text-sm font-semibold">
                <span className="truncate">{inn.battingTeam.name}</span>
                <span className="shrink-0 tabular-nums">{score(inn)}</span>
              </h2>
              {content(inn)}
            </section>
          ),
        )}
      </div>
    );

  const inn = state.innings[selected];
  return (
    <div className="space-y-3" {...swipe}>
      <div className={cn(segmentsClass, "grid-cols-2")}>
        {state.innings.map((i) => (
          <button
            key={i.index}
            type="button"
            aria-pressed={selected === i.index}
            onClick={() => onSelect(i.index as 0 | 1)}
            className={cn(segmentClass(selected === i.index), "flex-col px-4 py-1.5")}
          >
            <span className="block max-w-full truncate font-semibold">
              {i.battingTeam.name}
            </span>
            <span className="block text-xs font-normal tabular-nums">{score(i)}</span>
          </button>
        ))}
      </div>
      {card ? (
        <div className="bleed surface overflow-hidden">
          {content(inn)}
        </div>
      ) : (
        content(inn)
      )}
    </div>
  );
}

export default BothInnings;
