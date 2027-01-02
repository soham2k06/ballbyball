import { Skeleton } from "@/components/ui/skeleton";

/** A team card still to come: name, record, the players' initials and the captain. */
function TeamSkeleton() {
  return (
    <li className="surface flex h-[116px] flex-col justify-between p-4">
      <div>
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="mt-2.5 h-3 w-3/5" />
      </div>
      <div className="flex items-center justify-between">
        <div className="flex -space-x-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="size-7 rounded-full border-2 border-card" />
          ))}
        </div>
        <Skeleton className="h-3 w-20" />
      </div>
    </li>
  );
}

export default TeamSkeleton;
