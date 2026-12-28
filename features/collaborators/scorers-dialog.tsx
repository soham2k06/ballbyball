import { useNavigate } from "@tanstack/react-router";

import {
  Copy,
  Link2,
  Link2Off,
  LogOut,
  RefreshCw,
  Share2,
  UserMinus,
} from "lucide-react";
import { toast } from "sonner";

import {
  useCollaborators,
  useDisableInvite,
  useRemoveCollaborator,
  useResetInvite,
} from "@/api-hooks/use-collaborators";
import { track } from "@/lib/analytics";
import { share } from "@/lib/share";
import { abbreviateEntity } from "@/lib/utils";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import LoadingButton from "@/components/ui/loading-button";
import { Skeleton } from "@/components/ui/skeleton";

const inviteUrl = (token: string) =>
  `${window.location.origin}/invite/${token}`;

function Person({
  name,
  sub,
  image,
  action,
}: {
  name: string | null;
  sub?: string | null;
  image: string | null;
  action: React.ReactNode;
}) {
  return (
    <li className="flex items-center gap-2.5 py-2">
      <Avatar className="size-8">
        <AvatarImage src={image ?? ""} />
        <AvatarFallback className="text-xs">
          {abbreviateEntity(name ?? "")}
        </AvatarFallback>
      </Avatar>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">
          {name ?? "Unnamed"}
        </span>
        {sub && (
          <span className="block truncate text-xs text-muted-foreground">
            {sub}
          </span>
        )}
      </span>
      {action}
    </li>
  );
}

/**
 * Lets others score on your profile: an invite link anyone can open (they must
 * sign in to join), the people who joined, and the profiles you score for.
 */
function ScorersDialog({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const { data, isPending } = useCollaborators();
  const reset = useResetInvite();
  const disable = useDisableInvite();
  const remove = useRemoveCollaborator();

  const token = data?.inviteToken;

  async function handleShare() {
    if (!token) return;
    try {
      await share({
        content: "invite_link",
        title: "Score with me on BallByBall",
        text: "Join to score matches on my BallByBall profile",
        url: inviteUrl(token),
      });
    } catch {
      toast.error("Couldn't share the link");
    }
  }

  async function handleCopy() {
    if (!token) return;
    await navigator.clipboard.writeText(inviteUrl(token));
    toast.success("Invite link copied");
    track("content_shared", { content: "invite_link", method: "copy" });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Scorers</DialogTitle>
          <DialogDescription>
            People with your invite link can sign in and then score matches and
            edit players and teams on your profile.
          </DialogDescription>
        </DialogHeader>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Invite link</h3>
          {isPending ? (
            <Skeleton className="h-9 w-full" />
          ) : token ? (
            <>
              <div className="flex gap-2">
                <Input
                  readOnly
                  value={inviteUrl(token)}
                  className="h-9 font-mono text-xs"
                  onFocus={(e) => e.target.select()}
                />
                <Button
                  size="icon"
                  variant="outline"
                  className="size-9 shrink-0"
                  aria-label="Copy invite link"
                  onClick={handleCopy}
                >
                  <Copy className="size-4" />
                </Button>
                <Button
                  size="icon"
                  className="size-9 shrink-0"
                  aria-label="Share invite link"
                  onClick={handleShare}
                >
                  <Share2 className="size-4" />
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                <LoadingButton
                  size="sm"
                  variant="ghost"
                  loading={reset.isPending}
                  onClick={() =>
                    reset.mutate(undefined, {
                      onSuccess: () =>
                        toast.success(
                          "New link made. The old one no longer works.",
                        ),
                    })
                  }
                >
                  {!reset.isPending && <RefreshCw className="size-3.5" />} Reset
                  link
                </LoadingButton>
                <LoadingButton
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  loading={disable.isPending}
                  onClick={() =>
                    disable.mutate(undefined, {
                      onSuccess: () => toast.success("Invite link turned off"),
                    })
                  }
                >
                  {!disable.isPending && <Link2Off className="size-3.5" />} Turn
                  off
                </LoadingButton>
              </div>
              <p className="text-xs text-muted-foreground">
                Anyone with this link can join. Resetting or turning it off
                doesn&apos;t remove people who already joined.
              </p>
            </>
          ) : (
            <LoadingButton
              loading={reset.isPending}
              className="w-full"
              onClick={() => reset.mutate()}
            >
              {!reset.isPending && <Link2 className="size-4" />} Create invite
              link
            </LoadingButton>
          )}
        </section>

        <section>
          <h3 className="text-sm font-semibold">Who can score for you</h3>
          {isPending ? (
            <Skeleton className="mt-2 h-12 w-full" />
          ) : data?.collaborators.length ? (
            <ul className="divide-y">
              {data.collaborators.map((c) => (
                <Person
                  key={c.id}
                  name={c.name}
                  sub={c.email}
                  image={c.image}
                  action={
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      disabled={remove.isPending}
                      onClick={() =>
                        remove.mutate(c.id, {
                          onSuccess: () =>
                            toast.success(
                              `${c.name ?? "They"} can no longer score for you`,
                            ),
                        })
                      }
                    >
                      <UserMinus className="size-4" /> Remove
                    </Button>
                  }
                />
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              Nobody yet. Share your invite link to add scorers.
            </p>
          )}
        </section>

        {!!data?.profiles.length && (
          <section>
            <h3 className="text-sm font-semibold">You score for</h3>
            <ul className="divide-y">
              {data.profiles.map((p) => (
                <Person
                  key={p.id}
                  name={p.name}
                  image={p.image}
                  action={
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setOpen(false);
                          navigate({
                            to: "/matches",
                            search: { user: p.code },
                          });
                        }}
                      >
                        Open
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-8 text-destructive hover:text-destructive"
                        aria-label={`Stop scoring for ${p.name ?? "this profile"}`}
                        disabled={remove.isPending}
                        onClick={() =>
                          remove.mutate(p.id, {
                            onSuccess: () =>
                              toast.success("You left their profile"),
                          })
                        }
                      >
                        <LogOut className="size-4" />
                      </Button>
                    </div>
                  }
                />
              ))}
            </ul>
          </section>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default ScorersDialog;
