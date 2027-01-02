import { useMemo } from "react";

import { Trophy } from "lucide-react";
import { useQueryState } from "nuqs";

import { useRecords } from "@/api-hooks/use-records";
import { track } from "@/lib/analytics";

import { ListEmpty } from "@/components/list-page";
import SharedMark from "@/components/shared-mark";
import TabBar from "@/components/tab-bar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";

import { PlayerProfileProvider } from "@/features/players/profile/player-profile";

import { recordRows } from "./columns";
import Highlights from "./highlights";
import Leaders from "./leaders";
import { FilterButton, usePeriodFilter } from "./period-filter";
import { BattingTable, BowlingTable, MvpTable } from "./tables";

/** "runs" and "wickets" are from when the tabs were called that; shared links still use them. */
const TABS = [
  { id: "leaders", label: "Leaders" },
  { id: "runs", label: "Batting" },
  { id: "wickets", label: "Bowling" },
  { id: "mvp", label: "MVP" },
  { id: "highlights", label: "Highlights" },
];

/** Records page: one filter for every tab. */
function RecordsList() {
  const [tabParam, setTab] = useQueryState("tab");
  const tab = TABS.some((t) => t.id === tabParam) ? tabParam! : "leaders";
  const period = usePeriodFilter();
  const { filter } = period;
  const { records, isLoading } = useRecords(filter);
  const rows = useMemo(() => recordRows(records ?? []), [records]);
  const empty = !isLoading && !rows.some((x) => x.r.matchesPlayed > 0);
  const props = { rows, isLoading };

  return (
    <PlayerProfileProvider>
      <Tabs
        value={tab}
        onValueChange={(next) => {
          setTab(next === "leaders" ? null : String(next));
          track("records_tab_viewed", { tab: String(next) });
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Records</h1>
            <SharedMark className="lg:hidden" />
          </div>
          <FilterButton {...period} />
        </div>
        <div className="bleed mb-3 mt-2 border-b">
          <TabBar tabs={TABS} />
        </div>

        {empty ? (
          <ListEmpty
            icon={Trophy}
            title={filter.date ? "No matches then" : "No records yet"}
            description={filter.date ? "Nothing was played in that time." : "They fill in as you score matches."}
            action={filter.date && <Button onClick={() => period.setFilter({ date: null })}>See all time</Button>}
          />
        ) : (
          <>
            <TabsContent value="leaders" className="mt-0">
              <Leaders {...props} filter={filter} />
            </TabsContent>
            <TabsContent value="runs" className="mt-0">
              <BattingTable {...props} />
            </TabsContent>
            <TabsContent value="wickets" className="mt-0">
              <BowlingTable {...props} />
            </TabsContent>
            <TabsContent value="mvp" className="mt-0">
              <MvpTable {...props} />
            </TabsContent>
            <TabsContent value="highlights" className="mt-0">
              <Highlights filter={filter} />
            </TabsContent>
          </>
        )}
      </Tabs>
    </PlayerProfileProvider>
  );
}

export default RecordsList;
