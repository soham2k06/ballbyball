import { Link, useRouterState } from "@tanstack/react-router";

import { navItems } from "@/lib/constants";
import { usePrivateLink } from "@/lib/hooks/use-private-link";
import { cn } from "@/lib/utils";

interface NavItemProps {
  to: (typeof navItems)[number]["href"];
  children: React.ReactNode;
}

function NavItem({ children, to }: NavItemProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const linkTo = usePrivateLink();

  return (
    <li>
      <Link
        {...linkTo(to)}
        className={cn(
          "flex h-10 items-center rounded-full px-4 text-sm font-medium transition-colors hover:bg-secondary",
          to === pathname && "bg-primary/10 text-primary hover:bg-primary/10",
        )}
      >
        {children}
      </Link>
    </li>
  );
}

export default NavItem;
