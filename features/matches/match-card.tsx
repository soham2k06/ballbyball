import { Link } from "@tanstack/react-router";

import { Edit, Eye, MoreVertical, Play, Trash2 } from "lucide-react";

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

import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import ShareMatchButton from "@/features/match/share-match-button";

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
  year: "numeric",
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

  return (
    <li
      className={cn(
        "relative flex flex-col rounded-xl border bg-card text-card-foreground shadow-sm transition-colors",
        live && "border-primary/40 ring-1 ring-primary/20",
      )}
    >
      <div className="flex items-center gap-2 px-4 pt-3">
        {live ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
            <span className="relative flex size-2">
              {!notStarted && (
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
              )}
              <span className="relative inline-flex size-2 rounded-full bg-primary" />
            </span>
            {notStarted ? "Not started" : "In progress"}
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
            Finished
          </span>
        )}
        <span className="text-xs text-muted-foreground">
          {dateFmt.format(new Date(match.createdAt))} · {match.overs} ov
        </span>

        <div className="-mr-2 ml-auto flex shrink-0 items-center">
          {/* The card image needs both teams. */}
          {state && (
            <ShareMatchButton
              matchId={match.id}
              matchName={match.name}
              ownerRef={ownerRef}
              result={result?.text}
              className="size-8"
            />
          )}
          {canEdit && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-8 shrink-0"
                    aria-label={`More actions for ${match.name}`}
                  />
                }
              >
                <MoreVertical size={16} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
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
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <Link
        {...linkProps}
        className="flex flex-1 flex-col px-4 pb-3 pt-2 focus-visible:outline-none"
      >
        <h3 className="truncate text-base font-semibold leading-tight">
          {match.name}
        </h3>

        <div className="mt-3 space-y-1.5">
          {state?.innings.map((inn) => {
            // The latest super over, shown inline so the card keeps its height.
            const so = state.superOvers
              .at(-1)
              ?.find((s) => s.battingTeam.id === inn.battingTeam.id);
            const batting =
              live &&
              (so ? state.current === so.index : state.current === inn.index) &&
              (so ?? inn).balls.length > 0;
            const won = winnerId === inn.battingTeam.id;
            return (
              <div
                key={inn.index}
                className="flex items-baseline justify-between gap-3"
              >
                <span
                  className={cn(
                    "flex min-w-0 items-center gap-1.5 truncate text-sm",
                    won || batting ? "font-semibold" : "text-muted-foreground",
                  )}
                >
                  {inn.battingTeam.name}
                  {batting && (
                    <span
                      className="size-1.5 shrink-0 rounded-full bg-primary"
                      aria-label="batting"
                    />
                  )}
                </span>
                {inn.balls.length ? (
                  <span className="shrink-0 tabular-nums">
                    {so && (
                      <span
                        className="mr-1.5 rounded bg-muted px-1 py-px text-[11px] font-medium text-muted-foreground"
                        title={
                          state.superOvers.length > 1
                            ? `Super over ${so.round}`
                            : "Super over"
                        }
                      >
                        SO {so.balls.length ? `${so.runs}/${so.wickets}` : "–"}
                      </span>
                    )}
                    <span
                      className={cn(
                        "font-bold",
                        !(won || batting) && "text-muted-foreground",
                      )}
                    >
                      {inn.runs}/{inn.wickets}
                    </span>{" "}
                    <span className="text-xs text-muted-foreground">
                      ({oversStr(inn.legalBalls)})
                    </span>
                  </span>
                ) : (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    Yet to bat
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <p
          className={cn(
            "mt-3 text-sm",
            result ? "font-medium text-primary" : "text-muted-foreground",
          )}
        >
          {result?.text ??
            chase ??
            (notStarted
              ? "Waiting for the first ball"
              : finished
                ? "Match ended"
                : " ")}
        </p>
        {match.scoredByName && (
          <p className="mt-1 text-xs text-muted-foreground">
            Scored by {match.scoredByName}
          </p>
        )}
      </Link>

      <div className="px-4 pb-4">
        <Link
          {...linkProps}
          className={buttonVariants({
            variant: canScore ? "default" : "outline",
            size: "sm",
            className: "w-full",
          })}
        >
          {canScore ? (
            <>
              <Play className="mr-1.5 size-4" />{" "}
              {notStarted ? "Start scoring" : "Continue scoring"}
            </>
          ) : (
            <>
              <Eye className="mr-1.5 size-4" /> View scorecard
            </>
          )}
        </Link>
      </div>
    </li>
  );
}

export default MatchCard;
