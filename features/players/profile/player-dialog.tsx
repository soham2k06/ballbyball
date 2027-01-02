import { Link } from "@tanstack/react-router";

import { usePlayerMatches } from "@/api-hooks/use-player-matches";
import { usePlayerStats } from "@/api-hooks/use-player-stats";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import { cn } from "@/lib/utils";
import type { PlayerStats } from "@/types";

import CapBadge from "@/components/cap-badge";
import { Initials } from "@/components/list-page";
import { buttonVariants } from "@/components/ui/button";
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

import { FormGuide } from "@/features/players/stats/form-guide";

import {
  batAverage,
  batStrikeRate,
  bestFigures,
  bestFiguresOvers,
  bestScore,
  bestScoreBalls,
  economy,
  oversBowled,
  playedLine,
  playedStr,
  winRate,
} from "./numbers";
import {
  Blank,
  blankStats,
  Figure,
  Headline,
  type StatItem,
} from "./stat-blocks";

export interface ProfilePlayer {
  id: string;
  name: string;
}

function Row({ title, stats }: { title: string; stats: StatItem[] }) {
  return (
    <section>
      <h4 className="bg-muted/40 px-3 py-1.5 text-xs font-semibold text-muted-foreground">
        {title}
      </h4>
      <Headline stats={stats} className="border-t [&>div]:py-2" />
    </section>
  );
}

/** The numbers people look for first; the rest is on the full profile. */
function Content({
  player,
  data,
  onClose,
  onShowMatches,
}: {
  player: ProfilePlayer;
  /** Undefined while loading. */
  data: PlayerStats | undefined;
  onClose: () => void;
  onShowMatches: () => void;
}) {
  const userRef = useUserRef();
  const { data: matches } = usePlayerMatches(player.id);
  const won = matches && winRate(matches).percent;
  const loading = !data || !matches;
  return (
    <div className="space-y-4">
      <FormGuide
        playerId={player.id}
        onNavigate={onClose}
        onShowAll={onShowMatches}
      />
      <div className="divide-y overflow-hidden rounded-2xl border bg-card">
        <Row
          title="Overall"
          stats={
            loading
              ? blankStats(["Matches", "Win rate", "POTM", "Fighter", "Catches"])
              : [
                  ["Matches", playedStr(data)],
                  ["Win rate", won === null ? "-" : `${won}%`],
                  ["POTM", data.potm],
                  ["Fighter", data.fighter],
                  ["Catches", data.fielding.catches],
                ]
          }
        />
        <Row
          title="Batting"
          stats={
            loading
              ? blankStats(["Runs", "Average", "Strike rate", "Best"])
              : [
                  ["Runs", data.batting.runs],
                  ["Average", batAverage(data)],
                  ["Strike rate", batStrikeRate(data)],
                  [
                    "Best",
                    <Figure
                      key="best"
                      main={bestScore(data)}
                      off={bestScoreBalls(data)}
                    />,
                  ],
                ]
          }
        />
        <Row
          title="Bowling"
          stats={
            loading
              ? blankStats(["Wickets", "Overs", "Economy", "Best"])
              : [
                  ["Wickets", data.bowling.wickets],
                  ["Overs", oversBowled(data)],
                  ["Economy", economy(data)],
                  [
                    "Best",
                    <Figure
                      key="best"
                      main={bestFigures(data)}
                      off={bestFiguresOvers(data)}
                    />,
                  ],
                ]
          }
        />
      </div>
      <Link
        to="/players/$playerId"
        params={{ playerId: player.id }}
        search={{ user: userRef ?? undefined }}
        onClick={onClose}
        className={cn(buttonVariants(), "h-11 w-full")}
      >
        View full profile
      </Link>
    </div>
  );
}

/** A player at a glance: a drawer on phones, a dialog on desktop. */
function PlayerDialog({
  player,
  open,
  onOpenChange,
  onShowMatches,
}: {
  /** Stays set while closing, so the content doesn't vanish mid-animation. */
  player: ProfilePlayer | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Swaps this for the player's full match list. */
  onShowMatches: () => void;
}) {
  const isMobile = useMediaQuery("(max-width: 640px)");
  const { data, isLoading } = usePlayerStats(player?.id);

  const title = (
    <>
      <span className="truncate">{player?.name}</span>
      <CapBadge playerId={player?.id} />
    </>
  );
  const about = isLoading ? (
    <Blank>00 matches played</Blank>
  ) : (
    data && playedLine(data)
  );
  const content = player && (
    <Content
      player={player}
      data={data}
      onClose={() => onOpenChange(false)}
      onShowMatches={onShowMatches}
    />
  );

  if (isMobile)
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[92dvh] px-4 pb-6 pt-0">
          <DrawerHeader className="flex items-center gap-3 !px-0 text-left">
            <Initials name={player?.name ?? ""} className="size-11 text-sm" />
            <div className="min-w-0">
              <DrawerTitle className="flex items-center gap-1.5">
                {title}
              </DrawerTitle>
              <DrawerDescription render={<div />} className="truncate">
                {about}
              </DrawerDescription>
            </div>
          </DrawerHeader>
          <div className="overflow-y-auto overscroll-contain">{content}</div>
        </DrawerContent>
      </Drawer>
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="flex-row items-center gap-3 space-y-0">
          <Initials name={player?.name ?? ""} className="size-11 text-sm" />
          <div className="min-w-0 space-y-1">
            <DialogTitle className="flex items-center gap-1.5">
              {title}
            </DialogTitle>
            <DialogDescription render={<div />} className="truncate">
              {about}
            </DialogDescription>
          </div>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
}

export default PlayerDialog;
