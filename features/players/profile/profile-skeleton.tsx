import { MAIN_SIDE, PAIR } from "@/features/match/details/layout";
import SectionCard from "@/features/match/details/section-card";
import { DismissalsSkeleton } from "@/features/players/stats/dismissals";
import { FormGuide } from "@/features/players/stats/form-guide";
import { MatchList } from "@/features/players/stats/player-matches";

import { MatchBarsSkeleton } from "./match-bars";
import { RECENT } from "./overview-tab";
import RankedPlayers from "./ranked-players";
import Rivals from "./rivals";
import SplitTable, { phaseRows, situationRows } from "./split-table";
import { Blank, blankStats, Headline, StatRows } from "./stat-blocks";

const More = () => (
  <div className="flex h-10 items-center justify-center text-sm">
    <Blank>Show more</Blank>
  </div>
);

const HEADLINE = {
  batting: ["Runs", "Average", "Strike rate", "Best"],
  bowling: ["Wickets", "Economy", "Average", "Best"],
};
const ROWS = {
  batting: [
    "Innings",
    "Not outs",
    "Balls faced",
    "Fours",
    "Sixes",
    "Hundreds",
    "Fifties",
    "Thirties",
    "Twenties",
    "Ducks",
  ],
  bowling: [
    "Innings",
    "Overs",
    "Runs given",
    "Maidens",
    "Balls per wicket",
    "Hat-tricks",
    "Three-wicket hauls",
    "Five-wicket hauls",
  ],
};

function Overview({ playerId }: { playerId: string }) {
  return (
    <div className={MAIN_SIDE}>
      <div className="min-w-0 space-y-4">
        <FormGuide playerId={playerId} />
        <div className={PAIR}>
          <SectionCard title="Batting">
            <Headline
              className="border-b"
              stats={blankStats(HEADLINE.batting)}
            />
            <More />
          </SectionCard>
          <SectionCard title="Bowling">
            <Headline
              className="border-b"
              stats={blankStats(["Wickets", "Economy", "Overs", "Best"])}
            />
            <More />
          </SectionCard>
        </div>
        <SectionCard title="Fielding">
          <StatRows
            className="grid-cols-1 sm:grid-cols-3"
            stats={blankStats(["Catches", "Run outs", "Stumpings"])}
          />
        </SectionCard>
      </div>
      <SectionCard title="Recent matches">
        <MatchList data={[]} isFetching loadingRows={RECENT} userRef={null} />
        <div className="border-t">
          <More />
        </div>
      </SectionCard>
    </div>
  );
}

function Career({ kind }: { kind: "batting" | "bowling" }) {
  const batting = kind === "batting";
  return (
    <div className="space-y-4">
      <SectionCard title={`Career ${kind}`}>
        <Headline className="border-b" stats={blankStats(HEADLINE[kind])} />
        <StatRows
          className="sm:grid-cols-3 lg:grid-cols-4"
          stats={blankStats(ROWS[kind])}
        />
      </SectionCard>
      <div className={PAIR}>
        <SectionCard
          title={batting ? "Last 10 innings" : "Wickets in the last 10 innings"}
        >
          <MatchBarsSkeleton />
        </SectionCard>
        <div className="space-y-4">
          <SectionCard title={batting ? "Where the runs come from" : "Control"}>
            {/* As tall as the bar and its key. */}
            {batting && <div className="h-[62px]" />}
            <StatRows
              className={batting ? "border-t" : undefined}
              stats={blankStats(
                batting
                  ? ["In boundaries", "Dot balls"]
                  : ["Dot balls", "Extras", "Fours conceded", "Sixes conceded"],
              )}
            />
          </SectionCard>
          <SectionCard
            title={batting ? "How they get out" : "How they take wickets"}
          >
            <div className="p-3">
              <DismissalsSkeleton />
            </div>
          </SectionCard>
        </div>
      </div>
      <div className={PAIR}>
        <div className="space-y-4">
          <SplitTable
            title="By match phase"
            kind={kind}
            rows={phaseRows(undefined)}
          />
          <SplitTable
            title={
              batting
                ? "Batting first or chasing"
                : "Bowling first or defending"
            }
            kind={kind}
            rows={situationRows(undefined, kind)}
          />
        </div>
        <div className="space-y-4">
          <SectionCard title="Progress over time">
            <div className="px-3 pt-3">
              <div className="h-9 rounded-lg bg-muted" />
            </div>
            <MatchBarsSkeleton ticks />
          </SectionCard>
          {batting && (
            <RankedPlayers title="Best partners" players={undefined} empty="" />
          )}
        </div>
      </div>
    </div>
  );
}

export type ProfileTab =
  "overview" | "batting" | "bowling" | "matches" | "rivals";

/** A tab before its player arrives, built from the same parts so it's the same height. */
function TabSkeleton({ tab, playerId }: { tab: ProfileTab; playerId: string }) {
  return (
    <div aria-busy="true" aria-label="Loading player">
      {tab === "overview" ? (
        <Overview playerId={playerId} />
      ) : tab === "matches" ? (
        <SectionCard title="All matches">
          <MatchList data={[]} isFetching loadingRows={10} userRef={null} />
        </SectionCard>
      ) : tab === "rivals" ? (
        <Rivals playerId={playerId} records={undefined} />
      ) : (
        <Career kind={tab} />
      )}
    </div>
  );
}

export default TabSkeleton;
