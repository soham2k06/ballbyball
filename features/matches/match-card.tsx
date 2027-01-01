import { Link } from "@tanstack/react-router";

import {
  ChevronRight,
  Edit,
  Loader2,
  MoreVertical,
  Share2,
  Trash2,
  Trophy,
} from "lucide-react";

import { useCanEdit } from "@/lib/hooks/use-can-edit";
import { useOwnerRef } from "@/lib/hooks/use-owner-ref";
import { matchSetup } from "@/lib/hooks/use-scorer";
import {
  currentInnings,
  oversStr,
  replay,
  resultOf,
  round,
} from "@/lib/scoring";
import { cn } from "@/lib/utils";
import { UpdateMatchSchema } from "@/lib/validation/match";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import { MatchExtended } from "@/types";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { useShareMatch } from "@/features/match/share-match-button";
import StatusPill from "@/features/match/status-pill";

type Team = { teams: { id: string }[] };

interface MatchProps {
  match: MatchExtended;
  // eslint-disable-next-line no-unused-vars
  setMatchToDelete: (matchId: string) => void;
  // eslint-disable-next-line no-unused-vars
  setMatchToUpdate: (match: (UpdateMatchSchema & Team) | undefined) => void;
}

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

function MatchCard({ match, setMatchToDelete, setMatchToUpdate }: MatchProps) {
  const userRef = useUserRef();
  const ownerRef = useOwnerRef();
  const { canEdit } = useCanEdit();

  const state =
    match.teams.length === 2
      ? replay(matchSetup(match), match.ballEvents)
      : null;
  const finished = match.hasEnded || !!state?.isOver;
  const result = state ? resultOf(state, match.hasEnded) : null;
  const winnerId =
    state && result && result.winner !== -1
      ? state.setup.teams[result.winner].id
      : null;
  const live = !finished;
  const notStarted = live && !match.ballEvents.length;

  const { share, busy: sharing } = useShareMatch({
    matchId: match.id,
    matchName: match.name,
    ownerRef,
    result: result?.text,
  });

  const chase = (() => {
    if (!state || finished) return null;
    if (state.current === 0) {
      const inn = state.innings[0];
      return inn.balls.length
        ? `${inn.battingTeam.name} batting · ${round(inn.runRate)} runs per over`
        : null;
    }
    const inn = currentInnings(state);
    if (state.current % 2 === 0)
      return inn.balls.length
        ? `Super over · ${inn.battingTeam.name} ${inn.runs}/${inn.wickets} (${oversStr(inn.legalBalls)})`
        : `Tied · super over: ${inn.battingTeam.name} to bat first`;
    if (state.target == null) return null;
    const so = state.current > 1 ? " the super over" : "";
    if (!inn.balls.length)
      return `${inn.battingTeam.name} need ${state.target} to win${so}`;
    const need = state.target - inn.runs;
    const left = inn.maxBalls - inn.legalBalls;
    return `${inn.battingTeam.name} need ${need} off ${left} ball${left === 1 ? "" : "s"}${so}`;
  })();

  const linkProps = {
    to: "/match/$matchId",
    params: { matchId: match.id },
    search: { user: userRef ?? undefined },
  } as const;
  const canScore = live && canEdit;

  const needsMenu = !!state || canEdit;
  const action = canScore
    ? notStarted
      ? "Start scoring"
      : "Continue"
    : "Scorecard";

  return (
    <li className="surface relative flex flex-col transition-colors hover:bg-accent/40">
      <div className="flex min-h-12 items-center px-4 pt-2">
        <StatusPill
          status={finished ? "finished" : notStarted ? "upcoming" : "live"}
        />
      </div>

      <div className="flex flex-1 flex-col px-4 pb-4 pt-1">
        <h3 className="truncate text-lg font-bold leading-tight tracking-tight">
          {/* The ::after covers the card, so a tap anywhere but the menu opens the match. */}
          <Link
            {...linkProps}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring sm:after:rounded-2xl"
          >
            {match.name}
          </Link>
        </h3>
        <p className="mt-1 truncate text-sm text-muted-foreground">
          {dateFmt.format(new Date(match.createdAt))} · {match.overs} over
          {match.overs === 1 ? "" : "s"}
          {match.scoredByName && ` · scored by ${match.scoredByName}`}
        </p>

        <div className="mt-4 space-y-2.5">
          {state?.innings.map((inn, i) => {
            // The latest super over, shown inline so the card keeps its height.
            const so = state.superOvers
              .at(-1)
              ?.find((s) => s.battingTeam.id === inn.battingTeam.id);
            const won = winnerId === inn.battingTeam.id;
            const faded = !!winnerId && !won;
            return (
              <div key={inn.index} className="flex items-center gap-2.5">
                <span
                  aria-hidden
                  className={cn(
                    "size-2.5 shrink-0 rounded-full",
                    i ? "bg-amber-500" : "bg-blue-600 dark:bg-blue-500",
                  )}
                />
                <span
                  className={cn(
                    "flex min-w-0 flex-1 items-center gap-1.5 font-semibold",
                    faded && "font-medium text-muted-foreground",
                  )}
                >
                  <span className="truncate">{inn.battingTeam.name}</span>
                  {won && (
                    <Trophy
                      className="size-4 shrink-0 text-amber-500"
                      aria-label="Won"
                    />
                  )}
                </span>
                {inn.balls.length ? (
                  <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
                    {so && (
                      <span
                        className="self-center rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground"
                        title={
                          state.superOvers.length > 1
                            ? `Super over ${so.round}`
                            : "Super over"
                        }
                      >
                        SO {so.balls.length ? `${so.runs}/${so.wickets}` : "–"}
                      </span>
                    )}
                    <span className="text-sm text-muted-foreground">
                      ({oversStr(inn.legalBalls)})
                    </span>
                    <span
                      className={cn(
                        "text-xl font-bold leading-none",
                        faded && "text-muted-foreground",
                      )}
                    >
                      {inn.runs}/{inn.wickets}
                    </span>
                  </span>
                ) : (
                  <span className="shrink-0 text-sm text-muted-foreground">
                    Yet to bat
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-3 border-t pt-3 text-sm">
            <p
              className={cn(
                "min-w-0",
                result ? "font-semibold" : "text-muted-foreground",
              )}
            >
              {result?.text ??
                chase ??
                (notStarted
                  ? "Waiting for the first ball"
                  : finished
                    ? "Match ended"
                    : " ")}
            </p>
            <span className="flex shrink-0 items-center gap-0.5 font-semibold text-primary">
              {action} <ChevronRight className="size-4" />
            </span>
          </div>
        </div>
      </div>

      {needsMenu && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                size="icon"
                variant="ghost"
                className="absolute right-2 top-2"
                aria-label={`More actions for ${match.name}`}
              />
            }
          >
            {sharing ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <MoreVertical className="size-5" />
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {/* The card image needs both teams. */}
            {state && (
              <DropdownMenuItem disabled={sharing} onClick={share}>
                <Share2 /> Share
              </DropdownMenuItem>
            )}
            {canEdit && (
              <>
                <DropdownMenuItem
                  onClick={() =>
                    setMatchToUpdate({
                      ...match,
                      teamIds: match.teams.map((t) => t.id),
                    })
                  }
                >
                  <Edit /> Edit
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => setMatchToDelete(match.id)}
                >
                  <Trash2 /> Delete
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  );
}

export default MatchCard;
