import { Link } from "@tanstack/react-router";

import { usePlayerStats } from "@/api-hooks/use-player-stats";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import { cn, getOverStr } from "@/lib/utils";
import type { PlayerStats } from "@/types";

import CapBadge from "@/components/cap-badge";
import { Button, buttonVariants } from "@/components/ui/button";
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

import { FormGuide } from "@/features/players/stats/form-guide";
import { Stat } from "@/features/players/stats/stat";

import {
  batAverage,
  batStrikeRate,
  economy,
  playedLine,
  playedStr,
} from "./career";

export interface ProfilePlayer {
  id: string;
  name: string;
}

/** The numbers people look for first; the rest is on the full profile. */
const ROWS: {
  title: string;
  stats: [string, (d: PlayerStats) => number | string][];
}[] = [
  {
    title: "Matches",
    stats: [
      ["Played", playedStr],
      ["Won", (d) => d.matchesWon],
      ["POTM", (d) => d.potm],
      ["Catches", (d) => d.fielding.catches],
    ],
  },
  {
    title: "Batting",
    stats: [
      ["Runs", (d) => d.batting.runs],
      ["Avg", batAverage],
      ["SR", batStrikeRate],
      [
        "Best",
        ({ batting: { highestScore: h } }) =>
          h ? `${h.runs}${h.isNotout ? "*" : ""}` : "-",
      ],
    ],
  },
  {
    title: "Bowling",
    stats: [
      ["Wickets", (d) => d.bowling.wickets],
      ["Overs", (d) => getOverStr(d.bowling.balls)],
      ["Econ", economy],
      [
        "Best",
        ({ bowling: { bestSpell: b } }) =>
          b.wickets ? `${b.runs}/${b.wickets}` : "-",
      ],
    ],
  },
];

function Content({
  player,
  data,
  isLoading,
  onClose,
  onShowMatches,
}: {
  player: ProfilePlayer;
  data: PlayerStats | undefined;
  isLoading: boolean;
  onClose: () => void;
  onShowMatches: () => void;
}) {
  const userRef = useUserRef();
  return (
    <div className="space-y-3">
      <FormGuide playerId={player.id} onNavigate={onClose} />
      {ROWS.map(({ title, stats }) => (
        <section key={title}>
          <h4 className="mb-1.5 text-sm font-semibold">{title}</h4>
          <div className="grid grid-cols-4 gap-1.5">
            {stats.map(([label, value]) => (
              <Stat
                key={label}
                dataKey={label}
                isLoading={isLoading}
                data={data && value(data)}
              />
            ))}
          </div>
        </section>
      ))}
      <div className="!mt-4 grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-11" onClick={onShowMatches}>
          View all matches
        </Button>
        <Link
          to="/players/$playerId"
          params={{ playerId: player.id }}
          search={{ user: userRef ?? undefined }}
          onClick={onClose}
          className={cn(buttonVariants(), "h-11")}
        >
          View full profile
        </Link>
      </div>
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
  const played = isLoading ? (
    <Skeleton className="inline-block h-4 w-28 align-middle" />
  ) : (
    data && playedLine(data)
  );
  const content = player && (
    <Content
      player={player}
      data={data}
      isLoading={isLoading}
      onClose={() => onOpenChange(false)}
      onShowMatches={onShowMatches}
    />
  );

  if (isMobile)
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[92dvh] px-4 pb-6 pt-0">
          <DrawerHeader className="!px-0 text-left">
            <DrawerTitle className="flex items-center gap-1.5">
              {title}
            </DrawerTitle>
            <DrawerDescription render={<div />}>{played}</DrawerDescription>
          </DrawerHeader>
          <div className="overflow-y-auto overscroll-contain">{content}</div>
        </DrawerContent>
      </Drawer>
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            {title}
          </DialogTitle>
          <DialogDescription render={<div />}>{played}</DialogDescription>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
}

export default PlayerDialog;
