import type { ReactNode } from "react";

import { Link } from "@tanstack/react-router";

import { signInWithGoogle } from "@/lib/auth/client";
import { useAppSession } from "@/lib/auth/use-session";
import { useUserRef } from "@/lib/hooks/use-user-ref";

interface StartLinkProps {
  to: "/players" | "/teams" | "/matches";
  className?: string;
  children: ReactNode;
}

/**
 * Link to a private page from a public one. Signed out, it starts sign-in and
 * comes back to that page; a plain link would only bounce to the landing page.
 */
function StartLink({ to, className, children }: StartLinkProps) {
  const session = useAppSession();
  const userRef = useUserRef();

  if (!session && !userRef)
    return (
      <button
        type="button"
        onClick={() => signInWithGoogle(to)}
        className={className}
      >
        {children}
      </button>
    );

  return (
    <Link to={to} search={{ user: userRef ?? undefined }} className={className}>
      {children}
    </Link>
  );
}

export default StartLink;
