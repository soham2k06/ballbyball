import { useState } from "react";

import { ChevronDown, CircleDot, Hand, Swords, type LucideIcon } from "lucide-react";

import { usePlayerStats } from "@/api-hooks/use-player-stats";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { cn, getBowlerBestSpellStr, getOverStr, round } from "@/lib/utils";
import type { PlayerStats } from "@/types";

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

import { Stat } from "./stat";

function Section({
  title,
  icon: Icon,
  main,
  more,
}: {
  title: string;
  icon: LucideIcon;
  main: React.ReactNode;
  more?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <div className="mb-1.5 flex items-center justify-between">
        <h4 className="flex items-center gap-1.5 text-sm font-semibold">
          <Icon className="size-4 text-primary" /> {title}
        </h4>
        {more && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-0.5 text-xs font-medium text-primary"
            aria-expanded={open}
          >
            {open ? "Less" : "More"}
            <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
          </button>
        )}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {main}
        {open && more}
      </div>
    </section>
  );
}

function Content({
  data,
  isLoading,
}: {
  data: PlayerStats | undefined;
  isLoading: boolean;
}) {
  const matchesPlayed = data?.matchesPlayed;
  const batStrikeRate =
    Math.round(((data?.batting.runs ?? 0) / (data?.batting.balls ?? 1)) * 10000) / 100;
  const outTimes = data?.batting.wickets;
  const batAverage = (data?.batting.runs ?? 0) / (outTimes ?? 0);
  const highestScore = data?.batting.highestScore;
  const bestSpell = data?.bowling.bestSpell;
  const wickets = data?.bowling.wickets ?? 0;
  const bowlStrikeRate = wickets ? (data?.bowling.balls ?? 0) / wickets : 0;
  const s = (label: string, value: number | string | undefined) => (
    <Stat key={label} isLoading={isLoading} data={value} dataKey={label} />
  );

  return (
    <div className="space-y-4">
      <Section
        title="Batting"
        icon={Swords}
        main={[
          s("Runs", data?.batting.runs),
          s("Average", matchesPlayed && batAverage && batAverage !== Infinity ? round(batAverage) : "-"),
          s("Strike rate", data?.batting.balls ? batStrikeRate : "-"),
          s(
            "Best",
            data && highestScore
              ? `${highestScore.runs}${highestScore.isNotout ? "*" : ""} (${highestScore.balls})`
              : "-",
          ),
          s("50s", data?.batting.fifties),
          s("100s", data?.batting.centuries),
        ]}
        more={
          data && [
            s("Fours", data.batting.fours),
            s("Sixes", data.batting.sixes),
            s("Boundary %", round(data.batting.boundaryRate) + "%"),
            s("Dots", data.batting.dotsPlayed),
            s("Singles", data.batting.singles),
            s("20s", data.batting.twenties),
            s("30s", data.batting.thirties),
            s("Ducks", data.batting.ducks),
          ]
        }
      />
      <Section
        title="Bowling"
        icon={CircleDot}
        main={[
          s("Wickets", data?.bowling.wickets),
          s("Overs", getOverStr(data?.bowling.balls ?? 0)),
          s("Economy", data?.bowling.economy ? round(data.bowling.economy) : "-"),
          s("Best", getBowlerBestSpellStr(bestSpell)),
          s("Runs", data?.bowling.runs),
          s("Maidens", data?.bowling.maidens),
        ]}
        more={
          data && [
            s("Balls/wkt", bowlStrikeRate ? round(bowlStrikeRate) : "-"),
            s("Dots", data.bowling.dotBalls),
            s("Extras", data.bowling.extras),
            s("3 wkts", data.bowling.threeHauls),
            s("5 wkts", data.bowling.fiveHauls),
            s("Hat-tricks", round(data.bowling.hattricks)),
          ]
        }
      />
      <Section
        title="Fielding"
        icon={Hand}
        main={[
          s("Catches", data?.fielding.catches ?? 0),
          s("Run outs", data?.fielding.runOuts ?? 0),
          s("Stumpings", data?.fielding.stumpings ?? 0),
        ]}
      />
    </div>
  );
}

function PlayerStats({
  openedPlayer,
  setOpenedPlayer,
}: {
  openedPlayer:
    | {
        id: string | undefined;
        name: string | undefined;
      }
    | undefined;
  // eslint-disable-next-line no-unused-vars
  setOpenedPlayer: (playerId: string | undefined) => void;
}) {
  const isMobile = useMediaQuery("(max-width: 640px)");

  const playerId = openedPlayer?.id;
  const playerName = openedPlayer?.name;
  const { data, isLoading } = usePlayerStats(playerId);
  const matchesPlayed = data?.matchesPlayed;

  if (isMobile)
    return (
      <Drawer
        open={!!playerId}
        onOpenChange={() => setOpenedPlayer(playerId ? undefined : playerId)}
      >
        <DrawerContent className="max-h-[92dvh] px-4 pb-6 pt-0">
          <DrawerHeader className="!px-0 text-left">
            <DrawerTitle>{playerName ?? "Unknown"}</DrawerTitle>

            {isLoading ? (
              <Skeleton className="h-5 w-20">
                <DrawerDescription className="sr-only"></DrawerDescription>
              </Skeleton>
            ) : (
              <DrawerDescription>{matchesPlayed} match{matchesPlayed === 1 ? "" : "es"} played</DrawerDescription>
            )}
          </DrawerHeader>
          <div className="overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <Content data={data} isLoading={isLoading} />
          </div>
        </DrawerContent>
      </Drawer>
    );

  return (
    <Dialog
      open={!!playerId}
      onOpenChange={() => setOpenedPlayer(playerId ? undefined : playerId)}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{playerName ?? "-"}</DialogTitle>

          {isLoading ? (
            <Skeleton className="h-5 w-20">
              <DialogDescription className="sr-only"></DialogDescription>
            </Skeleton>
          ) : (
            <DialogDescription>{matchesPlayed} match{matchesPlayed === 1 ? "" : "es"} played</DialogDescription>
          )}
        </DialogHeader>
        <Content data={data} isLoading={isLoading} />
      </DialogContent>
    </Dialog>
  );
}

export default PlayerStats;
