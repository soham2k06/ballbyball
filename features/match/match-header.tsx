import type { ReactNode } from "react";

import { Link } from "@tanstack/react-router";

import { ChevronLeft } from "lucide-react";

import { useUserRef } from "@/lib/hooks/use-user-ref";
import { cn } from "@/lib/utils";

import { buttonVariants } from "@/components/ui/button";

/** Stays at the top while a match page scrolls: the way back, the match, its actions and, underneath, the tabs. */
function MatchHeader({
  title,
  actions,
  children,
}: {
  title: ReactNode;
  actions?: ReactNode;
  /** The tab bar. */
  children?: ReactNode;
}) {
  const userRef = useUserRef();
  return (
    <header className="sticky top-0 z-20 border-b bg-card">
      <div className="mx-auto w-full max-w-6xl px-4">
        <div className="flex h-14 items-center gap-1">
          <Link
            to="/matches"
            search={{ user: userRef ?? undefined }}
            aria-label="Back to matches"
            className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "-ml-2.5 size-10 shrink-0 rounded-full")}
          >
            <ChevronLeft className="size-6" />
          </Link>
          <h1 className="min-w-0 flex-1 truncate font-semibold">{title}</h1>
          {actions && <div className="-mr-2 flex shrink-0 items-center gap-0.5">{actions}</div>}
        </div>
        <div className="-mx-2 sm:mx-0">{children}</div>
      </div>
    </header>
  );
}

export default MatchHeader;
