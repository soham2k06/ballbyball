import { useEffect, useMemo, useRef } from "react";

import { toast } from "sonner";

import { useMatchRivalries } from "@/api-hooks/use-match-rivalries";
import { haptic, hapticForBall } from "@/lib/haptics";
import type { Scorer } from "@/lib/hooks/use-scorer";
import {
  allTimeMilestones,
  capChanges,
  detectMilestones,
  inningsAt,
  isSuperOverInnings,
  matchBalls,
  pairKey,
  rivalryFact,
  type AllTimeBests,
  type CapHolders,
  type Milestone,
  type MilestoneTone,
} from "@/lib/scoring";
import { cn } from "@/lib/utils";
import type { MatchExtended } from "@/types";

/** One shared id, so a new milestone replaces the one on screen instead of stacking. */
export const MILESTONE_TOAST_ID = "milestone";
const TOAST_ID = MILESTONE_TOAST_ID;
/** Extra milestones listed under the headline when one ball triggers several. */
const MAX_EXTRA = 2;

const TONE: Record<MilestoneTone, string> = {
  celebrate: "border-l-emerald-500",
  wicket: "border-l-destructive",
  tease: "border-l-amber-500",
  info: "border-l-primary",
};

function MilestoneToast({ events, onDismiss }: { events: Milestone[]; onDismiss: () => void }) {
  const [head, ...rest] = events;
  const extra = rest.slice(0, MAX_EXTRA);
  const hidden = rest.length - extra.length;
  return (
    // Tap anywhere to dismiss; Sonner handles swipe-away.
    <button
      type="button"
      onClick={onDismiss}
      aria-label={`${head.title}. Tap to dismiss`}
      className={cn(
        "flex w-full items-start gap-3 rounded-2xl border border-l-4 bg-background px-4 py-3 text-left shadow-lg sm:w-[356px]",
        TONE[head.tone],
      )}
    >
      <span className="text-2xl leading-none" aria-hidden>
        {head.emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-snug">{head.title}</span>
        {head.description && (
          <span className="mt-0.5 block text-sm text-muted-foreground">{head.description}</span>
        )}
        {extra.length > 0 && (
          <span className="mt-2.5 block space-y-1.5 border-t pt-2.5 text-sm">
            {extra.map((m) => (
              <span key={m.kind} className="flex items-center gap-2">
                <span aria-hidden>{m.emoji}</span>
                <span className="min-w-0 truncate">{m.title}</span>
              </span>
            ))}
            {hidden > 0 && <span className="block text-xs text-muted-foreground">+{hidden} more</span>}
          </span>
        )}
      </span>
    </button>
  );
}

/** Shows one toast for a ball's milestones (headline first), replacing any on screen. */
export function showMilestones(events: Milestone[]) {
  const big = events[0].priority >= 90;
  toast.custom((id) => <MilestoneToast events={events} onDismiss={() => toast.dismiss(id)} />, {
    id: TOAST_ID,
    duration: big ? 6000 : 4000,
    unstyled: true,
  });
}

/**
 * Live milestone toasts for the scorer: fires on each newly scored ball, never on
 * load or sync, and clears on undo. Also calls out a notable rivalry when
 * a batter is about to face a bowler for the first time in the match.
 */
export function useMilestoneToasts({
  match,
  scorer,
  caps,
  capNews,
  bests,
  enabled,
  nameOf,
}: {
  match: MatchExtended;
  scorer: Scorer;
  /** Current orange / purple cap holders (null while loading), to announce a change of hands. */
  caps: CapHolders | null;
  /** What the caps and records count ("ever", "this month"), or null to say nothing about them. */
  capNews: string | null;
  /** Bests from before this match (null while loading), to announce records as they fall. */
  bests: AllTimeBests | null;
  enabled: boolean;
  nameOf: (id: string) => string;
}) {
  const { state, data, ready } = scorer;
  const nameRef = useRef(nameOf);
  nameRef.current = nameOf;

  // Rivalry toasts just stay quiet if this fails.
  const history = useMatchRivalries(match, enabled);
  const historyMap = useMemo(
    () => new Map((history ?? []).map((h) => [pairKey(h.batsmanId, h.bowlerId), h])),
    [history],
  );

  // Ball milestones.
  const prevLen = useRef(data.balls.length);
  /** What the latest ball showed, so a rivalry call-out on the same ball joins it instead of replacing it. */
  const lastShown = useRef<{ len: number; events: Milestone[] }>({ len: -1, events: [] });
  /** Holders as of the previous ball; caps only count as changing hands between two known states. */
  const prevCaps = useRef<CapHolders | null>(null);
  useEffect(() => {
    const len = data.balls.length;
    const before = prevLen.current;
    prevLen.current = len;
    const capsBefore = prevCaps.current;
    prevCaps.current = caps;
    if (!enabled || !ready) return;
    if (len < before) {
      toast.dismiss(TOAST_ID);
      return;
    }
    if (len !== before + 1) return;
    const ball = data.balls[len - 1];
    const inn = inningsAt(state, ball.innings);
    if (!inn) return;
    // Super overs don't count towards anyone's records, so only the match's
    // own innings can set records or move a cap.
    const superOver = isSuperOverInnings(ball.innings);
    const events = [
      ...detectMilestones(inn, ball.innings === state.current ? state.target : null, nameRef.current, historyMap),
      ...(!superOver && capNews && capsBefore && caps ? capChanges(capsBefore, caps, nameRef.current, capNews) : []),
      ...(!superOver && bests ? allTimeMilestones(bests, matchBalls(data.balls), nameRef.current, capNews) : []),
    ].sort((a, b) => b.priority - a.priority);
    lastShown.current = { len, events };
    haptic(hapticForBall(ball, events.some((e) => e.tone === "celebrate" && e.priority >= 45)));
    if (events.length) showMilestones(events);
  }, [data.balls, enabled, ready, state, historyMap, caps, capNews, bests]);

  // Rivalry call-out when a new striker/bowler pairing is set.
  const { strikerId, bowlerId } = data.lineup;
  const prevPair = useRef<string | null>(null);
  const announced = useRef(new Set<string>());
  useEffect(() => {
    const pair = strikerId && bowlerId ? pairKey(strikerId, bowlerId) : null;
    const changed = prevPair.current !== null && pair !== prevPair.current;
    const first = prevPair.current === null;
    prevPair.current = pair ?? "";
    if (first || !changed || !pair || !enabled || !ready || !history || state.isOver) return;
    if (announced.current.has(pair)) return;
    const met = data.balls.some((b) => b.batsmanId === strikerId && b.bowlerId === bowlerId);
    if (met) return;
    const fact = rivalryFact(strikerId!, bowlerId!, history, nameRef.current);
    if (!fact) return;
    announced.current.add(pair);
    const same = lastShown.current.len === data.balls.length ? lastShown.current.events : [];
    showMilestones([...same, fact]);
  }, [strikerId, bowlerId, enabled, ready, history, state.isOver, data.balls]);
}
