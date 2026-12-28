import { useQueryState } from "nuqs";

import { track } from "@/lib/analytics";

import BattingRecords from "@/features/records/batting-records";
import BowlingRecords from "@/features/records/bowling-records";
import DatePicker from "@/features/records/date-picker";
import Highlights from "@/features/records/highlights";
import MVP from "@/features/records/mvp";

import { Select } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

function RecordsList() {
  const [tab, setTab] = useQueryState("tab");
  const [date, setDate] = useQueryState("date");
  const [matches, setMatches] = useQueryState("matches");

  return (
    <Tabs
      defaultValue="runs"
      value={tab ?? "runs"}
      onValueChange={(val) => {
        setTab(val);
        track("records_tab_viewed", { tab: String(val) });
      }}
    >
      <div className="mb-4 space-y-2 sm:flex sm:items-center sm:justify-between sm:gap-2 sm:space-y-0">
        <TabsList className="grid h-auto w-full grid-cols-4 sm:inline-grid sm:w-auto">
          <TabsTrigger value="runs" className="px-4 py-1.5">
            Runs
          </TabsTrigger>
          <TabsTrigger value="wickets" className="px-4 py-1.5">
            Wickets
          </TabsTrigger>
          <TabsTrigger value="mvp" className="px-4 py-1.5">
            MVP
          </TabsTrigger>
          <TabsTrigger value="highlights" className="px-2 py-1.5 sm:px-4">
            Highlights
          </TabsTrigger>
        </TabsList>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <DatePicker
            date={date}
            setDate={(next) => {
              setDate(next);
              track("records_filtered", { filter: "date", value: next ?? "all" });
            }}
          />
          <Select
            aria-label="Matches to include"
            className="h-9 px-2 sm:w-40"
            value={matches ?? "all"}
            onChange={(e) => {
              setMatches(e.target.value);
              track("records_filtered", {
                filter: "matches",
                value: e.target.value,
              });
            }}
          >
            <option value="all">All matches</option>
            <option value="5">Last 5 matches</option>
            <option value="10">Last 10 matches</option>
            <option value="20">Last 20 matches</option>
          </Select>
        </div>
      </div>
      <BattingRecords matches={matches} date={date} />
      <BowlingRecords matches={matches} date={date} />
      <MVP matches={matches} date={date} />
      <Highlights matches={matches} date={date} />
    </Tabs>
  );
}

export default RecordsList;
