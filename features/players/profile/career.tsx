import type { ReactNode } from "react";

import {
  Award,
  CircleDot,
  Hand,
  HeartHandshake,
  Swords,
  type LucideIcon,
} from "lucide-react";

import { cn, getBowlerBestSpellStr, getOverStr, round } from "@/lib/utils";
import type { PlayerStats } from "@/types";

import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { Dismissals } from "@/features/players/stats/dismissals";
import { Stat } from "@/features/players/stats/stat";

/** A player who played for both sides counts one appearance per side; show the real match count too. */
export const playedStr = (d: PlayerStats) =>
  d.distinctMatches < d.matchesPlayed
    ? `${d.matchesPlayed} (${d.distinctMatches})`
    : d.matchesPlayed;

export const playedLine = (d: PlayerStats) =>
  d.distinctMatches < d.matchesPlayed
    ? `${d.matchesPlayed} appearances (${d.distinctMatches} match${d.distinctMatches === 1 ? "" : "es"})`
    : `${d.matchesPlayed} match${d.matchesPlayed === 1 ? "" : "es"} played`;

/** Runs per dismissal; "-" until they've scored and been out. */
export const batAverage = ({ batting: b }: PlayerStats) =>
  b.runs && b.wickets ? round(b.runs / b.wickets) : "-";

export const batStrikeRate = ({ batting: b }: PlayerStats) =>
  b.balls ? round((b.runs / b.balls) * 100) : "-";

export const economy = ({ bowling: b }: PlayerStats) =>
  b.economy ? round(b.economy) : "-";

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
          tone === "good"
            ? "text-emerald-700 dark:text-emerald-400"
            : "text-rose-600 dark:text-rose-400",
        )}
      >
        {label}
      </p>
      <p className="mt-1 truncate font-bold">{rival.name}</p>
      <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
        {line}
      </p>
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
            <div className="flex h-[1.5em] items-center text-[11px]">
              <Skeleton className="h-2.5 w-16" />
            </div>
            <div className="mt-1 flex h-6 items-center">
              <Skeleton className="h-4 w-20" />
            </div>
            <div className="mt-0.5 flex h-4 items-center">
              <Skeleton className="h-3 w-24" />
            </div>
            {/* The hint wraps to two lines in the narrow mobile cards. */}
            <div className="mt-1.5 flex h-[1.5em] items-center text-[11px]">
              <Skeleton className="h-2.5 w-full" />
            </div>
            <div className="flex h-[1.5em] items-center text-[11px] sm:hidden">
              <Skeleton className="h-2.5 w-2/3" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

type Row = [
  label: string,
  value: (d: PlayerStats) => number | string | undefined,
];

const MATCHES: Row[] = [
  ["Played", playedStr],
  ["Won", (d) => d.matchesWon],
  ["POTM", (d) => d.potm],
];

const BATTING: Row[] = [
  ["Runs", (d) => d.batting.runs],
  ["Average", batAverage],
  ["Strike rate", batStrikeRate],
  [
    "Best",
    ({ batting: { highestScore: h } }) =>
      h ? `${h.runs}${h.isNotout ? "*" : ""} (${h.balls})` : "-",
  ],
  ["Fours", (d) => d.batting.fours],
  ["Sixes", (d) => d.batting.sixes],
  ["100s", (d) => d.batting.centuries],
  ["50s", (d) => d.batting.fifties],
  ["30s", (d) => d.batting.thirties],
  ["20s", (d) => d.batting.twenties],
  ["Singles", (d) => d.batting.singles],
  ["Dot balls", (d) => d.batting.dotsPlayed],
  ["Boundary %", (d) => `${round(d.batting.boundaryRate)}%`],
  ["Ducks", (d) => d.batting.ducks],
];

const BOWLING: Row[] = [
  ["Wickets", (d) => d.bowling.wickets],
  ["Economy", economy],
  ["Best", (d) => getBowlerBestSpellStr(d.bowling.bestSpell)],
  ["Overs", (d) => getOverStr(d.bowling.balls)],
  ["Runs", (d) => d.bowling.runs],
  ["Maidens", (d) => d.bowling.maidens],
  [
    "Balls/wicket",
    ({ bowling: b }) => (b.wickets ? round(b.balls / b.wickets) : "-"),
  ],
  ["Dot balls", (d) => d.bowling.dotBalls],
  ["Extras", (d) => d.bowling.extras],
  ["3-fers", (d) => d.bowling.threeHauls],
  ["5-fers", (d) => d.bowling.fiveHauls],
  ["Hat-tricks", (d) => round(d.bowling.hattricks)],
];

const FIELDING: Row[] = [
  ["Catches", (d) => d.fielding.catches],
  ["Run outs", (d) => d.fielding.runOuts],
  ["Stumpings", (d) => d.fielding.stumpings],
];

function StatGrid({ rows, data, isLoading }: { rows: Row[] } & CareerProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-3 gap-1.5",
        rows.length > 3 && "sm:grid-cols-4",
      )}
    >
      {rows.map(([label, value]) => (
        <Stat
          key={label}
          dataKey={label}
          isLoading={isLoading}
          data={data && value(data)}
        />
      ))}
    </div>
  );
}

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
        <Icon className="size-4 text-primary" /> {title}
      </h2>
      {children}
    </section>
  );
}

interface CareerProps {
  data: PlayerStats | undefined;
  isLoading: boolean;
}

/** Everything we know about a player's career, for their full profile. */
function Career(props: CareerProps) {
  const { data, isLoading } = props;
  return (
    <div className="space-y-5">
      <Section title="Matches" icon={Award}>
        <StatGrid rows={MATCHES} {...props} />
      </Section>
      <Tabs defaultValue="batting">
        <TabsList className="grid h-11 w-full grid-cols-2">
          <TabsTrigger value="batting" className="h-full gap-1.5">
            <Swords className="size-4" /> Batting
          </TabsTrigger>
          <TabsTrigger value="bowling" className="h-full gap-1.5">
            <CircleDot className="size-4" /> Bowling
          </TabsTrigger>
        </TabsList>
        <TabsContent value="batting" className="space-y-4">
          <StatGrid rows={BATTING} {...props} />
          {data?.dismissals && <Dismissals dismissals={data.dismissals} />}
        </TabsContent>
        <TabsContent value="bowling">
          <StatGrid rows={BOWLING} {...props} />
        </TabsContent>
      </Tabs>
      <Section title="Fielding" icon={Hand}>
        <StatGrid rows={FIELDING} {...props} />
      </Section>
      {isLoading ? (
        <RivalsSkeleton />
      ) : (
        data?.rivals && <Rivals rivals={data.rivals} />
      )}
    </div>
  );
}

export default Career;
