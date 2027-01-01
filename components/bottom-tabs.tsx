import { Link, useRouterState } from "@tanstack/react-router";

import { CircleUser, Swords, Trophy, Users, type LucideIcon } from "lucide-react";

import { usePrivateLink } from "@/lib/hooks/use-private-link";
import { cn } from "@/lib/utils";

import CricketBall from "./cricket-ball";

interface Tab {
  name: string;
  to: "/matches" | "/teams" | "/records" | "/versus" | "/you";
  icon: LucideIcon | typeof CricketBall;
  /** Other pages that belong to the tab. */
  also?: string;
}

/** The same five tabs as the apps. */
const TABS: Tab[] = [
  { name: "Matches", to: "/matches", icon: CricketBall },
  { name: "Squad", to: "/teams", icon: Users, also: "/players" },
  { name: "Records", to: "/records", icon: Trophy },
  { name: "Versus", to: "/versus", icon: Swords },
  { name: "You", to: "/you", icon: CircleUser, also: "/guide" },
];

/** Main navigation on phones and tablets, fixed to the bottom of the screen. Wider screens use the links in the top bar. */
function BottomTabs() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const linkTo = usePrivateLink();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {TABS.map(({ name, to, icon: Icon, also }) => {
          const on = pathname.startsWith(to) || (!!also && pathname.startsWith(also));
          return (
            <li key={to}>
              <Link
                {...linkTo(to)}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  on && "font-semibold text-primary",
                )}
              >
                <Icon aria-hidden className="size-6" strokeWidth={on ? 2.4 : 1.9} />
                {name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default BottomTabs;
