import { useState } from "react";

import { Award, ChevronDown, CircleDot, Hand, HeartHandshake, Swords, type LucideIcon } from "lucide-react";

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

import { Dismissals } from "./dismissals";
import { FormGuide } from "./form-guide";
import { Stat } from "./stat";
import CapBadge from "@/components/cap-badge";

/** A player who played for both sides counts one appearance per side; show the real match count too. */
const playedStr = (d: PlayerStats) =>
  d.distinctMatches < d.matchesPlayed ? `${d.matchesPlayed} (${d.distinctMatches})` : d.matchesPlayed;

const playedLine = (d: PlayerStats) =>
  d.distinctMatches < d.matchesPlayed
    ? `${d.matchesPlayed} appearances (${d.distinctMatches} match${d.distinctMatches === 1 ? "" : "es"})`
    : `${d.matchesPlayed} match${d.matchesPlayed === 1 ? "" : "es"} played`;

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

type Rival = NonNullable<NonNullable<PlayerStats["rivals"]>["nemesis"]>;

function RivalCard({
  label,
  hint,
  rival,
  tone,
  line,
}: {
  label: string;
  hint: string;
  rival: Rival;
  tone: "good" | "bad";
  line: string;
}) {
  return (
    <div className="min-w-0 rounded-lg bg-muted/60 px-3 py-2.5">
      <p
        className={cn(
          "text-[11px] font-semibold uppercase tracking-wide",
          tone === "good" ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400",
        )}
      >
        {label}
      </p>
      <p className="mt-1 truncate font-bold">{rival.name}</p>
      <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">{line}</p>
      <p className="mt-1.5 text-[11px] text-muted-foreground/80">{hint}</p>
    </div>
  );
}

function Rivals({ rivals }: { rivals: NonNullable<PlayerStats["rivals"]> }) {
  const { nemesis, favouriteBowler, bunny, toughestBatter } = rivals;
  const runsOff = (r: Rival) => `${r.runs} off ${r.balls} balls`;
  const cards = [
    nemesis && (
      <RivalCard
        key="nemesis"
        label="Nemesis"
        hint="Bowler who's got them out most"
        rival={nemesis}
        tone="bad"
        line={`Out ${nemesis.wickets}× · ${runsOff(nemesis)}`}
      />
    ),
    favouriteBowler && (
      <RivalCard
        key="fav"
        label="Favourite bowler"
        hint="Most runs scored off"
        rival={favouriteBowler}
        tone="good"
        line={runsOff(favouriteBowler)}
      />
    ),
    bunny && (
      <RivalCard
        key="bunny"
        label="Bunny"
        hint="Batter they've dismissed most"
        rival={bunny}
        tone="good"
        line={`Dismissed ${bunny.wickets}× · ${runsOff(bunny)}`}
      />
    ),
    toughestBatter && (
      <RivalCard
        key="tough"
        label="Toughest batter"
        hint="Most runs conceded to"
        rival={toughestBatter}
        tone="bad"
        line={runsOff(toughestBatter)}
      />
    ),
  ].filter(Boolean);
  if (!cards.length) return null;
  return (
    <section>
      <h4 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
        <HeartHandshake className="size-4 text-primary" /> Rivalries
      </h4>
      <div className="grid grid-cols-2 gap-1.5">{cards}</div>
    </section>
  );
}

/** Same box model as RivalCard: each bar sits in a line of the real text's height. */
function RivalsSkeleton() {
  return (
    <section>
      <h4 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
        <HeartHandshake className="size-4 text-primary" /> Rivalries
      </h4>
      <div className="grid grid-cols-2 gap-1.5">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="rounded-lg bg-muted/60 px-3 py-2.5">
            <p className="flex h-[1.5em] items-center text-[11px]">
              <Skeleton className="h-2.5 w-16" />
            </p>
            <p className="mt-1 flex h-6 items-center">
              <Skeleton className="h-4 w-20" />
            </p>
            <p className="mt-0.5 flex h-4 items-center">
              <Skeleton className="h-3 w-24" />
            </p>
            {/* The hint wraps to two lines in the narrow mobile cards. */}
            <p className="mt-1.5 flex h-[1.5em] items-center text-[11px]">
              <Skeleton className="h-2.5 w-full" />
            </p>
            <p className="flex h-[1.5em] items-center text-[11px] sm:hidden">
              <Skeleton className="h-2.5 w-2/3" />
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Content({
  playerId,
  data,
  isLoading,
  onShowMatches,
}: {
  playerId: string | undefined;
  data: PlayerStats | undefined;
  isLoading: boolean;
  onShowMatches?: () => void;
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
      {playerId && <FormGuide playerId={playerId} onShowAll={onShowMatches} />}
      <Section
        title="Matches"
        icon={Award}
        main={[
          s("Played", data && playedStr(data)),
          s("Won", data?.matchesWon),
          s("POTM", data?.potm),
        ]}
      />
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
            s("Dot balls", data.batting.dotsPlayed),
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
            s("Balls/wicket", bowlStrikeRate ? round(bowlStrikeRate) : "-"),
            s("Dot balls", data.bowling.dotBalls),
            s("Extras", data.bowling.extras),
            s("3-fers", data.bowling.threeHauls),
            s("5-fers", data.bowling.fiveHauls),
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
      {data?.dismissals && <Dismissals dismissals={data.dismissals} />}
      {isLoading ? <RivalsSkeleton /> : data?.rivals && <Rivals rivals={data.rivals} />}
    </div>
  );
}

function PlayerStats({
  openedPlayer,
  setOpenedPlayer,
  onShowMatches,
}: {
  /** Opens the player's full match list (the stats view closes first). */
  // eslint-disable-next-line no-unused-vars
  onShowMatches?: (playerId: string) => void;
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
  const showMatches =
    onShowMatches && playerId
      ? () => {
          setOpenedPlayer(undefined);
          onShowMatches(playerId);
        }
      : undefined;

  if (isMobile)
    return (
      <Drawer
        open={!!playerId}
        onOpenChange={() => setOpenedPlayer(playerId ? undefined : playerId)}
      >
        <DrawerContent className="max-h-[92dvh] px-4 pb-6 pt-0">
          <DrawerHeader className="!px-0 text-left">
            <DrawerTitle className="flex items-center gap-1.5">
              {playerName ?? "Unknown"}
              <CapBadge playerId={openedPlayer?.id} />
            </DrawerTitle>

            {isLoading ? (
              <Skeleton className="h-5 w-20">
                <DrawerDescription className="sr-only"></DrawerDescription>
              </Skeleton>
            ) : (
              <DrawerDescription>{data && playedLine(data)}</DrawerDescription>
            )}
          </DrawerHeader>
          <div className="overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <Content playerId={playerId} data={data} isLoading={isLoading} onShowMatches={showMatches} />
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
          <DialogTitle className="flex items-center gap-1.5">
            {playerName ?? "-"}
            <CapBadge playerId={openedPlayer?.id} />
          </DialogTitle>

          {isLoading ? (
            <Skeleton className="h-5 w-20">
              <DialogDescription className="sr-only"></DialogDescription>
            </Skeleton>
          ) : (
            <DialogDescription>{data && playedLine(data)}</DialogDescription>
          )}
        </DialogHeader>
        <Content playerId={playerId} data={data} isLoading={isLoading} onShowMatches={showMatches} />
      </DialogContent>
    </Dialog>
  );
}

export default PlayerStats;
