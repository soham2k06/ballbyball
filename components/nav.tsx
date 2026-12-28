import { useState } from "react";

import { Link, useLocation, useNavigate } from "@tanstack/react-router";

import { Eye, Link2, LogOut, Menu, PenLine, Users, X } from "lucide-react";
import { toast } from "sonner";

import { track } from "@/lib/analytics";
import { signOut } from "@/lib/auth/client";
import { useAppSession } from "@/lib/auth/use-session";
import { navItems } from "@/lib/constants";
import { shareUrl } from "@/lib/share";
import { abbreviateEntity } from "@/lib/utils";
import { useCollaborators } from "@/api-hooks/use-collaborators";
import { useCanEdit } from "@/lib/hooks/use-can-edit";
import { useUserRef } from "@/lib/hooks/use-user-ref";

import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTrigger,
} from "@/components/ui/drawer";

import DarkModeToggle from "./dark-mode-toggle";
import GoogleButton from "./google-button";
import NavItem from "./nav-item";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { TypographyH2 } from "./ui/typography";

import ScorersDialog from "@/features/collaborators/scorers-dialog";

/** Pages that show the signed-in user's data, so a share link can point at them. */
const SHAREABLE_PATHS = ["/matches", "/teams", "/players", "/records", "/rivalries", "/match/"];

function Nav() {
  const session = useAppSession();
  const userRef = useUserRef();
  const location = useLocation();

  const navigate = useNavigate();
  const { isCollaborator } = useCanEdit();
  const { data: collab } = useCollaborators();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [scorersOpen, setScorersOpen] = useState(false);

  function handleCopyLink() {
    const code = session?.user?.code;
    if (!code) return toast.error("Error getting link");
    // Link to the page on screen, with its filters, if it shows your data.
    const { pathname, search } = location;
    const own = SHAREABLE_PATHS.some((p) => pathname.startsWith(p));
    const params = Object.fromEntries(
      Object.entries(search).flatMap(([k, v]) =>
        k !== "user" && typeof v === "string" ? [[k, v]] : [],
      ),
    );
    const link = own ? shareUrl(pathname, code, params) : shareUrl("/", code);
    navigator.clipboard.writeText(link);
    toast.success("Link copied to clipboard");
    track("content_shared", { content: "profile_link", method: "copy" });
  }

  return (
    <nav className="sticky top-0 z-10 border-b bg-card py-4 max-xl:p-4">
      <div className="mx-auto flex max-w-7xl items-center justify-between">
        <Link
          to="/"
          search={{ user: userRef ?? undefined }}
          className="inline-flex items-center gap-2"
        >
          <img src="/logo.png" alt="Logo" width={40} height={40} />
          <h2 className="hidden text-2xl font-semibold tracking-tighter xl:block">
            ballbyball.
          </h2>
        </Link>
        <ul className="hidden whitespace-nowrap lg:flex">
          {navItems.map((item) => (
            <NavItem key={item.name} to={item.href}>
              {item.name}
            </NavItem>
          ))}
        </ul>

        <Drawer
          open={isDrawerOpen}
          onOpenChange={setIsDrawerOpen}
          swipeDirection="right"
        >
          <div className="flex items-center gap-3">
            <DarkModeToggle />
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
                <DropdownMenuTrigger className="focus:outline-none">
                  <Avatar>
                    <AvatarImage src={session.user?.image ?? ""} />
                    <AvatarFallback>
                      {abbreviateEntity(session?.user?.name ?? "")}
                    </AvatarFallback>
                  </Avatar>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuLabel className="flex items-center gap-2.5 px-2.5 py-2">
                    <Avatar className="size-9">
                      <AvatarImage src={session.user?.image ?? ""} />
                      <AvatarFallback>
                        {abbreviateEntity(session?.user?.name ?? "")}
                      </AvatarFallback>
                    </Avatar>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {session.user?.name}
                      </span>
                      {session.user?.email && (
                        <span className="block truncate text-xs font-normal">
                          {session.user.email}
                        </span>
                      )}
                    </span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleCopyLink}>
                    <Link2 /> Copy share link
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setScorersOpen(true)}>
                    <Users /> Scorers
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
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => signOut()}
                  >
                    <LogOut /> Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <GoogleButton />
            )}
            <DrawerTrigger className="lg:hidden">
              <Menu />
            </DrawerTrigger>
          </div>
          <DrawerContent>
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-2 top-4"
              onClick={() => setIsDrawerOpen(false)}
            >
              <X className="size-5" />
            </Button>
            <DrawerHeader className="mb-4 text-left">
              <Link to="/" className="inline-flex items-center gap-2">
                <img src="/logo.png" alt="Logo" width={40} height={40} />
                <TypographyH2 className="text-2xl font-semibold tracking-tighter">
                  ballbyball.
                </TypographyH2>
              </Link>
            </DrawerHeader>
            <ul>
              {navItems.map((item) => (
                <NavItem
                  key={item.name}
                  to={item.href}
                  onClick={() => setIsDrawerOpen(false)}
                >
                  {item.name}
                </NavItem>
              ))}
            </ul>
            <p className="mb-2 mt-auto text-center text-sm">
              Made with ❤️ by{" "}
              <a
                href="https://sohamb.tech"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                Soham Bhikadiya
              </a>
            </p>
          </DrawerContent>
        </Drawer>
      </div>
      {session && <ScorersDialog open={scorersOpen} setOpen={setScorersOpen} />}
    </nav>
  );
}

export default Nav;
