import { Skeleton } from "@/components/ui/skeleton";

const NAMES = ["w-24", "w-32", "w-20", "w-28"];

/** A player row still to come. Names differ in length, like real ones. */
function PlayerSkeleton({ index }: { index: number }) {
  return (
    <li className="flex h-12 items-center gap-2.5 border-b bg-card pl-4 pr-3 sm:rounded-xl sm:border sm:pl-2">
      <Skeleton className="size-7 rounded-full" />
      <Skeleton className={`h-3.5 ${NAMES[index % NAMES.length]}`} />
      <Skeleton className="ml-auto h-4 w-1" />
    </li>
  );
}

export default PlayerSkeleton;
