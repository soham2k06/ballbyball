import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

import PlayerMatches from "@/features/players/stats/player-matches";

import PlayerDialog, { type ProfilePlayer } from "./player-dialog";

const OpenProfileContext = createContext<
  ((player: ProfilePlayer) => void) | null
>(null);

/**
 * Lets any `PlayerName` below open that player's profile. Inside a drawer, put
 * this within the drawer's content, so tapping the profile doesn't count as a
 * tap outside the drawer and close it.
 */
export function PlayerProfileProvider({ children }: { children: ReactNode }) {
  const [player, setPlayer] = useState<ProfilePlayer | null>(null);
  const [open, setOpen] = useState(false);
  const [matchesOf, setMatchesOf] = useState<string>();
  const show = useCallback((next: ProfilePlayer) => {
    setPlayer(next);
    setOpen(true);
  }, []);

  return (
    <OpenProfileContext.Provider value={show}>
      {children}
      <PlayerDialog
        player={player}
        open={open}
        onOpenChange={setOpen}
        onShowMatches={() => {
          setOpen(false);
          setMatchesOf(player?.id);
        }}
      />
      <PlayerMatches playerId={matchesOf} setPlayerMatchesOpen={setMatchesOf} />
    </OpenProfileContext.Provider>
  );
}

/** Opens a player's profile, or null where there's no `PlayerProfileProvider`. */
export const useOpenProfile = () => useContext(OpenProfileContext);

/** A player's name that opens their profile. Plain text without a `PlayerProfileProvider`. */
export function PlayerName({
  id,
  name,
  fill,
  className,
  children,
}: ProfilePlayer & {
  /** Makes the whole closest `relative` parent tappable, not just the name. */
  fill?: boolean;
  className?: string;
  /** Shown instead of the plain name. */
  children?: ReactNode;
}) {
  const open = useOpenProfile();
  if (!open) return <span className={className}>{children ?? name}</span>;
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => open({ id, name })}
      className={cn(
        "text-left underline-offset-4 hover:underline focus-visible:outline-none",
        fill
          ? "after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
          : "rounded-sm focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {children ?? name}
    </button>
  );
}
