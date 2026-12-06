import { StatGrid } from "./records-table";

function OverallMVPRecords({
  mvp,
  isFetching,
}: {
  mvp: {
    catches: number;
    runOuts: number;
    stumpings: number;
  }[];
  isFetching: boolean;
}) {
  const allRecords = mvp.reduce(
    (acc, { catches, runOuts, stumpings }) => {
      acc.catches += catches;
      acc.runOuts += runOuts;
      acc.stumpings += stumpings;

      return acc;
    },
    {
      catches: 0,
      runOuts: 0,
      stumpings: 0,
    },
  );

  return (
    <StatGrid
      isLoading={isFetching}
      title="Overall fielding"
      items={[
        { label: "Catches", value: allRecords.catches },
        { label: "Run outs", value: allRecords.runOuts },
        { label: "Stumpings", value: allRecords.stumpings },
      ]}
    />
  );
}

export default OverallMVPRecords;
