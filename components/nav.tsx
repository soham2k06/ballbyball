import { useState } from "react";

import { Link, useNavigate } from "@tanstack/react-router";

import { Eye, Link2, LogOut, PenLine, Trophy, Users } from "lucide-react";

import { signOut } from "@/lib/auth/client";
import { useAppSession } from "@/lib/auth/use-session";
import { navItems } from "@/lib/constants";
import { abbreviateEntity, cn } from "@/lib/utils";
import { useCollaborators } from "@/api-hooks/use-collaborators";
import { useCanEdit } from "@/lib/hooks/use-can-edit";
import { useCopyShareLink } from "@/lib/hooks/use-copy-share-link";
import { useUserRef } from "@/lib/hooks/use-user-ref";

import BottomTabs from "./bottom-tabs";
import DarkModeToggle from "./dark-mode-toggle";
import GoogleButton from "./google-button";
import Logo from "./logo";
import NavItem from "./nav-item";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

import ScorersDialog from "@/features/collaborators/scorers-dialog";
import CapsDialog from "@/features/settings/caps-dialog";

interface NavProps {
  /** The landing page, which always shows the logo. */
  landing?: boolean;
}

function Nav({ landing = false }: NavProps) {
  const session = useAppSession();
  const userRef = useUserRef();
  const navigate = useNavigate();
  const { isCollaborator } = useCanEdit();
  const { data: collab } = useCollaborators();
  const [scorersOpen, setScorersOpen] = useState(false);
  const [capsOpen, setCapsOpen] = useState(false);

  const copyLink = useCopyShareLink();

  // On phones the bottom tabs do its job. It's only needed there to sign in, or to show whose profile this is.
  const barOnPhones = landing || !session || !!userRef;

  return (
    <>
      <nav
        aria-label="Top"
        className={cn(
          "border-b bg-card px-4 py-2.5 lg:sticky lg:top-0 lg:z-10 lg:py-4",
          !barOnPhones && "max-lg:hidden",
        )}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link
            to="/"
            search={{ user: userRef ?? undefined }}
            className="inline-flex items-center gap-2"
            aria-label="BallByBall home"
          >
            <Logo />
            <h2 className="hidden text-2xl font-semibold tracking-tighter xl:block">ballbyball.</h2>
          </Link>
          <ul className="hidden gap-1 whitespace-nowrap lg:flex">
            {navItems.map((item) => (
              <NavItem key={item.name} to={item.href}>
                {item.name}
              </NavItem>
            ))}
          </ul>

          <div className="flex items-center gap-3">
            <div className="max-lg:hidden">
              <DarkModeToggle />
            </div>
            {userRef && (
              <div
                className="flex size-10 items-center justify-center rounded-full border bg-muted/40"
                title={isCollaborator ? "Scoring on a shared profile" : "Read only"}
              >
                {isCollaborator ? <PenLine className="size-5" /> : <Eye className="size-5" />}
              </div>
            )}
            {session ? (
              <DropdownMenu>
                <DropdownMenuTrigger className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-ring max-lg:hidden">
                  <Avatar>
                    <AvatarImage src={session.user?.image ?? ""} />
                    <AvatarFallback>{abbreviateEntity(session?.user?.name ?? "")}</AvatarFallback>
                  </Avatar>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuLabel className="flex items-center gap-2.5 px-2.5 py-2">
                    <Avatar className="size-9">
                      <AvatarImage src={session.user?.image ?? ""} />
                      <AvatarFallback>{abbreviateEntity(session?.user?.name ?? "")}</AvatarFallback>
                    </Avatar>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-foreground">{session.user?.name}</span>
                      {session.user?.email && (
                        <span className="block truncate text-xs font-normal">{session.user.email}</span>
                      )}
                    </span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={copyLink}>
                    <Link2 /> Copy share link
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setScorersOpen(true)}>
                    <Users /> Scorers
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setCapsOpen(true)}>
                    <Trophy /> Stats period
                  </DropdownMenuItem>
                  {!!collab?.profiles.length && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel className="text-xs font-normal">You score for</DropdownMenuLabel>
                      {collab.profiles.map((p) => (
                        <DropdownMenuItem
                          key={p.id}
                          onClick={() => navigate({ to: "/matches", search: { user: p.code } })}
                        >
                          <PenLine /> <span className="truncate">{p.name ?? p.code}</span>
                        </DropdownMenuItem>
                      ))}
                    </>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={() => signOut()}>
                    <LogOut /> Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <GoogleButton />
            )}
          </div>
        </div>
        {session && <ScorersDialog open={scorersOpen} setOpen={setScorersOpen} />}
        {session && <CapsDialog open={capsOpen} setOpen={setCapsOpen} />}
      </nav>
      <BottomTabs />
    </>
  );
}

export default Nav;
