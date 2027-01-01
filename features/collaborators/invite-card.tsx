import { Link, useNavigate } from "@tanstack/react-router";

import { isAxiosError } from "axios";
import { Link2Off, Users } from "lucide-react";
import { toast } from "sonner";

import { useAcceptInvite, useInvite } from "@/api-hooks/use-collaborators";
import { signInWithGoogle } from "@/lib/auth/client";
import { useAppSession } from "@/lib/auth/use-session";
import { abbreviateEntity } from "@/lib/utils";

import GoogleIcon from "@/components/google-icon";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import LoadingButton from "@/components/ui/loading-button";
import { Skeleton } from "@/components/ui/skeleton";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto mt-6 max-w-sm rounded-2xl border bg-card p-6 text-center shadow-sm sm:mt-16">
      {children}
    </div>
  );
}

/** Join someone's profile from their invite link. Joining needs an account, so every ball scored has a name on it. */
function InviteCard({ token }: { token: string }) {
  const session = useAppSession();
  const navigate = useNavigate();
  const { data: invite, isPending, error } = useInvite(token);
  const { mutate: accept, isPending: accepting } = useAcceptInvite(token);

  const goToProfile = (code: string) =>
    navigate({ to: "/matches", search: { user: code } });

  if (isPending)
    return (
      <Shell>
        <Skeleton className="mx-auto size-16 rounded-full" />
        <Skeleton className="mx-auto mt-4 h-6 w-48" />
        <Skeleton className="mx-auto mt-2 h-4 w-60" />
        <Skeleton className="mt-6 h-10 w-full" />
      </Shell>
    );

  if (error || !invite)
    return (
      <Shell>
        <Link2Off className="mx-auto size-10 text-muted-foreground" />
        <h1 className="mt-3 text-lg font-semibold">
          This invite link no longer works
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          It was reset or turned off. Ask for a new link.
        </p>
        <Link
          to="/"
          className={buttonVariants({
            variant: "outline",
            className: "mt-6 w-full",
          })}
        >
          Go home
        </Link>
      </Shell>
    );

  const name = invite.ownerName?.split(" ")[0] ?? "Someone";

  return (
    <Shell>
      <Avatar className="mx-auto size-16">
        <AvatarImage src={invite.ownerImage ?? ""} />
        <AvatarFallback>
          {abbreviateEntity(invite.ownerName ?? "")}
        </AvatarFallback>
      </Avatar>

      {invite.isOwner ? (
        <>
          <h1 className="mt-4 text-lg font-semibold">
            This is your invite link
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Send it to the people who score for you. They sign in, and can then
            score and edit on your profile.
          </p>
          <Link
            to="/matches"
            className={buttonVariants({ className: "mt-6 w-full" })}
          >
            My matches
          </Link>
        </>
      ) : invite.joined ? (
        <>
          <h1 className="mt-4 text-lg font-semibold">
            You already score for {name}
          </h1>
          <Button
            className="mt-6 w-full"
            onClick={() => goToProfile(invite.ownerCode)}
          >
            Go to {name}&apos;s matches
          </Button>
        </>
      ) : (
        <>
          <h1 className="mt-4 text-lg font-semibold">
            {name} invited you to score
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            You&apos;ll be able to score matches and manage players and teams on{" "}
            {name}&apos;s profile. Everything you score is saved with your name.
          </p>
          {session ? (
            <LoadingButton
              loading={accepting}
              className="mt-6 w-full"
              onClick={() =>
                accept(undefined, {
                  onSuccess: ({ ownerCode }) => {
                    toast.success(`You can now score for ${name}`);
                    goToProfile(ownerCode);
                  },
                  onError: (err) =>
                    toast.error(
                      (isAxiosError(err) && err.response?.data?.error) ||
                        "Couldn't join. Try again.",
                    ),
                })
              }
            >
              <Users className="size-4" /> Join as a scorer
            </LoadingButton>
          ) : (
            <>
              <Button
                variant="outline"
                className="mt-6 w-full gap-2"
                onClick={() => signInWithGoogle()}
              >
                <GoogleIcon /> Sign in to join
              </Button>
              <p className="mt-2 text-xs text-muted-foreground">
                You need an account so we can show who scored.
              </p>
            </>
          )}
        </>
      )}
    </Shell>
  );
}

export default InviteCard;
