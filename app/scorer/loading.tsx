import ScorerSkeleton from "@/features/match/scorer/scorer-skeleton";

function Loading() {
  return (
    <div className="flex w-full justify-center p-3 md:p-6">
      <ScorerSkeleton instant />
    </div>
  );
}

export default Loading;
