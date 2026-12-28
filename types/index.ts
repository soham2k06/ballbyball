import { Dispatch, SetStateAction } from "react";

import { Match, Player, Team } from "@prisma/client";

import type { Ball, Lineup, Partner, PlayerInsights, RecordBall, Rivalry, WicketKind } from "@/lib/scoring";

type OverlayStateProps = {
  open: boolean;
  setOpen: Dispatch<SetStateAction<boolean>>;
};

type PlayerScore = {
  runs: number;
  totalBalls: number;
  wickets: number;
  runRate: number;
  extras: number;
};

type PlayerPerformance = {
  name: string;
  matchesPlayed: number;
  inningsPlayed: number;
  matchesWon: number;
  /** Player of the match awards (career tables only; per-match scoring leaves it out). */
  potm?: number;
  playerId: string;
  runsScored: number;
  ballsFaced: number;
  runConceded: number;
  ballsBowled: number;
  wicketsTaken: number;
  catches: number;
  runOuts: number;
  stumpings: number;
  fours: number;
  sixes: number;
  economy: number;
  strikeRate: number;
  thirties: number;
  fifties: number;
  centuries: number;
  is2: boolean;
  is3: boolean;
  isDuck: boolean;
  maidens: number;
  team: string;
  points: number;
};

type PlayerStats = {
  name: string;
  batting: {
    runs: number;
    balls: number;
    wickets: number;

    ducks: number;
    twenties: number;
    thirties: number;
    fifties: number;
    centuries: number;
    highestScore: {
      runs: number;
      balls: number;
      isNotout: boolean;
    };

    boundaryRate: number;
    dotsPlayed: number;
    singles: number;
    fours: number;
    sixes: number;
  };
  bowling: {
    runs: number;
    balls: number;
    wickets: number;
    maidens: number;
    dotBalls: number;
    // dotBallsRate: number;
    bestSpell: {
      wickets: number;
      runs: number;
      balls: number;
    };
    extras: number;
    economy: number;
    fiveHauls: number;
    threeHauls: number;
    hattricks: number;
  };
  fielding: { catches: number; runOuts: number; stumpings: number };
  /** Times out, by kind of dismissal. */
  dismissals?: Partial<Record<WicketKind, number>>;
  /** Finished matches their team won. */
  matchesWon: number;
  /** Player of the match awards. */
  potm: number;
  /** Career head-to-head highlights; each is null when nothing stands out yet. */
  rivals?: {
    nemesis: RivalStat | null;
    favouriteBowler: RivalStat | null;
    bunny: RivalStat | null;
    toughestBatter: RivalStat | null;
  };
  matchesPlayed: number;
  /** Distinct matches; less than matchesPlayed when they played for both sides. */
  distinctMatches: number;
};

type RivalStat = { id: string; name: string; runs: number; balls: number; wickets?: number };

type PlayerInsightsResponse = Omit<PlayerInsights, "partners"> & {
  partners: (Partner & { name: string })[];
};

type PlayerMatches = {
  id: string;
  name: string;
  batScore: PlayerScore & { isNotout: boolean };
  bowlScore: PlayerScore;
  hasPlayerWon?: boolean;
  winInfo: string;
  createdAt: Date;
  /** Set when the player was on both teams: the side this row is for (one row each). */
  team?: string;
};

type TopPerformant = PlayerPerformance & {
  type: "batsman" | "bowler";
  name: string;
};

type RivalriesResult = Rivalry;

type BattingRecordsType = {
  player: {
    id: string;
    name: string;
  };
  runs: number;
  ballsFaced: number;
  matchesPlayed: number;
  innings: number;
  milestones: {
    highestScore: {
      runs: number;
      balls: number;
      isNotout: boolean;
    };
    thirties: number;
    fifties: number;
    centuries: number;
  };
  average: number;
  strikeRate: number;
  notOuts: number;
  fours: number;
  sixes: number;
};

type BowlingRecordsType = {
  player: {
    id: string;
    name: string;
  };
  wickets: number;
  totalBalls: number;
  matchesPlayed: number;
  economy: number;
  strikeRate: number;
  maidens: number;
  threeHauls: number;
  fiveHauls: number;
  bestSpell: { wickets: number; runs: number; balls: number };
  runsConceded: number;
  dots: number;
  hattricks: number;
};

type RecordType = {
  id: string;
  name: string;
  matchesPlayed: number;
  inningsPlayed: number;
  matchesWon: number;
  /** Finished matches where they were player of the match. */
  potm: number;
  /** Balls the player faced or was dismissed on. */
  batBalls: RecordBall[];
  /** Balls the player bowled. */
  bowlBalls: RecordBall[];
  /** Dismissals the player took part in as a fielder. */
  fieldBalls: RecordBall[];
};

type RecordsProps = {
  date: string | null;
  matches: string | null;
};

// ** Schema relations types

type TeamRecord = {
  /** Finished matches with at least one ball. */
  played: number;
  won: number;
  lost: number;
  tied: number;
};

type TeamWithPlayers = Team & {
  players: Player[];
  /** Only sent by the paginated teams list. */
  record?: TeamRecord;
};

type PlayerSimplified = Pick<Player, "id" | "name">;

type MatchTeamInfo = {
  id: string;
  name: string;
  batFirst?: boolean;
  players: PlayerSimplified[];
  playerIds: string[];
};

type MatchExtended = Omit<Match, "lastOpId" | "lineup"> & {
  lineup: Lineup | null;
  teams: MatchTeamInfo[];
  ballEvents: Ball[];
  /** First name of whoever scored it, when that wasn't the owner (list only). */
  scoredByName?: string | null;
};

export type {
  OverlayStateProps,
  PlayerPerformance,
  PlayerStats,
  TeamWithPlayers,
  TeamRecord,
  MatchExtended,
  PlayerInsightsResponse,
  PlayerMatches,
  PlayerScore,
  PlayerSimplified,
  TopPerformant,
  RivalriesResult,
  BattingRecordsType,
  BowlingRecordsType,
  RecordType,
  MatchTeamInfo,
  RecordsProps,
};
