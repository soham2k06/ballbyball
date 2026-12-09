import { Link, useRouterState } from "@tanstack/react-router";

import { signInWithGoogle } from "@/lib/auth/client";
import { useAppSession } from "@/lib/auth/use-session";
import { navItems } from "@/lib/constants";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import { cn } from "@/lib/utils";

interface NavItemProps {
  to: (typeof navItems)[number]["href"];
  children: React.ReactNode;
  onClick?: () => void;
}

function NavItem({ children, to, onClick }: NavItemProps) {
  const session = useAppSession();
  const userRef = useUserRef();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const isPrivateAndUnauthenticated =
    !userRef && !session && to !== "/guide" && to !== "/scorer";

  return (
    <li
      onClick={() => {
        if (isPrivateAndUnauthenticated) signInWithGoogle(to);
      }}
    >
      <Link
        {...(isPrivateAndUnauthenticated
          ? { to: "/" }
          : { to, search: { user: userRef ?? undefined } })}
        onClick={onClick}
        className={cn(
          "block rounded-md p-3 font-normal transition-colors hover:bg-secondary",
          { "bg-primary-foreground text-primary": to === pathname },
        )}
      >
        {children}
      </Link>
    </li>
  );
}

export default NavItem;
