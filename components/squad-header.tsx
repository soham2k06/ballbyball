import { Link, useRouterState } from "@tanstack/react-router";

import { usePrivateLink } from "@/lib/hooks/use-private-link";
import { cn } from "@/lib/utils";

import { segmentClass, segmentsClass } from "./ui/segments";

interface SquadHeaderProps {
  /** What you can add or make on this page. */
  actions?: React.ReactNode;
}

/** Teams and players are two pages under one title, each a tap from the other. */
function SquadHeader({ actions }: SquadHeaderProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const linkTo = usePrivateLink();

  return (
    <div className="mb-4">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Squad</h1>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Squad" className={cn(segmentsClass, "grid-cols-2 sm:w-64")}>
          {(["/teams", "/players"] as const).map((to) => (
            <Link key={to} {...linkTo(to)} className={segmentClass(pathname === to)}>
              {to === "/teams" ? "Teams" : "Players"}
            </Link>
          ))}
        </nav>
        {actions && <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">{actions}</div>}
      </div>
    </div>
  );
}

export default SquadHeader;
