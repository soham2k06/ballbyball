import { Link } from "@tanstack/react-router";

import { ChevronRight } from "lucide-react";

import { usePlayerMatches } from "@/api-hooks/use-player-matches";
import type { HistoryFilter } from "@/lib/history";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { cn, getOverStr, round } from "@/lib/utils";
import { useUserRef } from "@/lib/hooks/use-user-ref";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Skeleton } from "@/components/ui/skeleton";

import { filterLabel } from "@/features/records/period-filter";

interface PlayerMatchesProps {
  playerId: string | undefined;
  /** Which of their matches; all of them without one. */
  filter?: HistoryFilter;
  // eslint-disable-next-line no-unused-vars
  setPlayerMatchesOpen: (playerId: string | undefined) => void;
}

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function Summary({
  label,
  value,
  isLoading,
}: {
  label: string;
  value: React.ReactNode;
  isLoading?: boolean;
}) {
  return (
    <div className="rounded-xl bg-muted/60 px-2 py-1.5 text-center">
      {isLoading ? (
        <div className="flex h-[22.5px] items-center justify-center">
          <Skeleton className="h-5 w-8" />
        </div>
      ) : (
        <p className="text-lg font-bold tabular-nums leading-tight">{value}</p>
      )}
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
    </div>
  );
}

type MatchesData = ReturnType<typeof usePlayerMatches>["data"];

function SummaryRow({
  data = [],
  isFetching,
}: {
  data: MatchesData;
  isFetching: boolean;
}) {
  const decided = data.filter((m) => m.hasPlayerWon !== undefined);
  const won = decided.filter((m) => m.hasPlayerWon).length;
  const winRate = decided.length ? round((won / decided.length) * 100, 0) : 0;
  return (
    <div className="grid grid-cols-3 gap-2">
      <Summary label="Played" value={data.length} isLoading={isFetching} />
      <Summary label="Won" value={won} isLoading={isFetching} />
      <Summary label="Win rate" value={`${winRate}%`} isLoading={isFetching} />
    </div>
  );
}

export function MatchList({
  data = [],
  isFetching,
  userRef,
  onNavigate,
  className,
  loadingRows = 6,
}: {
  data: MatchesData;
  isFetching: boolean;
  userRef: string | null;
  /** Called when a match is opened, e.g. to close the dialog this is in. */
  onNavigate?: () => void;
  className?: string;
  /** Placeholders to show; match how many will come if you know. */
  loadingRows?: number;
}) {
  return (
    <ul className={cn("divide-y", className)}>
      {isFetching ? (
        Array.from({ length: loadingRows }).map((_, i) => (
          <li key={i} className="flex items-center gap-3 px-4 py-3" aria-hidden>
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1">
              <div className="flex h-5 items-center justify-between gap-2">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="h-3 w-16" />
              </div>
              <div className="mt-1 flex gap-1.5">
                <Skeleton className="h-5 w-14 rounded-md" />
                <Skeleton className="h-5 w-16 rounded-md" />
              </div>
              <div className="mt-1 flex h-4 items-center">
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
            <Skeleton className="size-4 shrink-0 rounded-sm" />
          </li>
        ))
      ) : data.length ? (
        data.map((match) => {
          const didBat = match.batScore.totalBalls > 0;
          const didBowl =
            match.bowlScore.totalBalls > 0 || match.bowlScore.runs > 0;
          const result =
            match.hasPlayerWon === undefined
              ? null
              : match.hasPlayerWon
                ? "W"
                : "L";
          return (
            <li key={`${match.id}-${match.team ?? ""}`}>
              <Link
                to="/match/$matchId"
                params={{ matchId: match.id }}
                search={{ user: userRef ?? undefined }}
                onClick={onNavigate}
                className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50"
              >
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    result === "W" &&
                      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
                    result === "L" && "bg-destructive/10 text-destructive",
                    !result && "bg-muted text-muted-foreground",
                  )}
                  aria-label={
                    result === "W"
                      ? "Won"
                      : result === "L"
                        ? "Lost"
                        : "No result"
                  }
                >
                  {result ?? "–"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-sm font-semibold">
                      {match.name}
                      {match.team && (
                        <span className="font-normal text-muted-foreground"> · for {match.team}</span>
                      )}
                    </p>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {dateFmt.format(new Date(match.createdAt))}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5 text-xs tabular-nums">
                    <span
                      className={cn(
                        "rounded-md px-1.5 py-0.5",
                        didBat
                          ? "bg-primary/10 text-primary"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {didBat ? (
                        <>
                          <span className="font-semibold">
                            {match.batScore.runs}
                            {match.batScore.isNotout && "*"}
                          </span>{" "}
                          ({match.batScore.totalBalls})
                        </>
                      ) : (
                        "Didn't bat"
                      )}
                    </span>
                    <span
                      className={cn(
                        "rounded-md px-1.5 py-0.5",
                        didBowl
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {didBowl ? (
                        <>
                          <span className="font-semibold">
                            {match.bowlScore.runs}/{match.bowlScore.wickets}
                          </span>{" "}
                          ({getOverStr(match.bowlScore.totalBalls)})
                        </>
                      ) : (
                        "Didn't bowl"
                      )}
                    </span>
                  </div>
                  {match.winInfo && (
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {match.winInfo}
                    </p>
                  )}
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          );
        })
      ) : (
        <li className="px-4 py-10 text-center text-sm text-muted-foreground">
          No matches yet.
        </li>
      )}
    </ul>
  );
}

const TITLE = "Matches";

function PlayerMatches({ playerId, filter, setPlayerMatchesOpen }: PlayerMatchesProps) {
  const description = (filter && filterLabel(filter)) || "Every match this player was part of.";
  const userRef = useUserRef();
  const isMobile = useMediaQuery("(max-width: 640px)");
  const { data = [], isLoading: isFetching } = usePlayerMatches(playerId, filter);
  const onOpenChange = (open: boolean) =>
    !open && setPlayerMatchesOpen(undefined);

  if (isMobile)
    return (
      <Drawer open={!!playerId} onOpenChange={onOpenChange}>
        <DrawerContent className="h-[85dvh]">
          <DrawerHeader className="space-y-3 border-b px-4 pb-3 pt-3 text-left">
            <div>
              <DrawerTitle>{TITLE}</DrawerTitle>
              <DrawerDescription>{description}</DrawerDescription>
            </div>
            <SummaryRow data={data} isFetching={isFetching} />
          </DrawerHeader>
          <MatchList
            data={data}
            isFetching={isFetching}
            userRef={userRef}
            onNavigate={() => setPlayerMatchesOpen(undefined)}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]"
          />
        </DrawerContent>
      </Drawer>
    );

  return (
    <Dialog open={!!playerId} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:p-0">
        <DialogHeader className="space-y-3 border-b p-4">
          <div>
            <DialogTitle>{TITLE}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </div>
          <SummaryRow data={data} isFetching={isFetching} />
        </DialogHeader>
        <MatchList
          data={data}
          isFetching={isFetching}
          userRef={userRef}
          onNavigate={() => setPlayerMatchesOpen(undefined)}
          className="max-h-[60dvh] overflow-y-auto overscroll-contain"
        />
      </DialogContent>
    </Dialog>
  );
}

export default PlayerMatches;
