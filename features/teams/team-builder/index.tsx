import { FormEvent, useEffect, useMemo, useState } from "react";

import {
  ArrowRight,
  Loader2,
  Search,
  TrendingUp,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";

import {
  usePlayers,
  useSortedPlayersByPerformance,
} from "@/api-hooks/use-players";
import { useCreateMultipleTeams } from "@/lib/hooks";
import { abbreviateEntity, cn, toastError, toPercentage } from "@/lib/utils";
import { PlayerSimplified } from "@/types";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import LoadingButton from "@/components/ui/loading-button";

import { TeamContainer } from "./team-container";
import CapBadge from "@/components/cap-badge";

export interface BuilderPlayer extends PlayerSimplified {
  points?: number;
}

interface TeamState {
  name: string;
  players: BuilderPlayer[];
}

const EMPTY_TEAMS: TeamState[] = [
  { name: "Team 1", players: [] },
  { name: "Team 2", players: [] },
];

function TeamBuilder() {
  const { players: normalPlayers, isLoading, isFetched } = usePlayers();
  const [sortPlayers, setSortPlayers] = useState(false);
  const {
    sortedPlayers,
    isLoading: isSorting,
    isSorted,
    sort,
  } = useSortedPlayersByPerformance({ enabled: sortPlayers });

  const [players, setPlayers] = useState<BuilderPlayer[]>([]);
  const [open, setOpen] = useState(false);
  const [teams, setTeams] = useState<TeamState[]>(EMPTY_TEAMS);
  const [query, setQuery] = useState("");

  const points = (i: 0 | 1) =>
    teams[i].players.reduce((acc, p) => acc + (p.points ?? 0), 0);
  const [p1, p2] = [points(0), points(1)];
  const winPercentages = isSorted && p1 && p2 ? toPercentage(p1, p2) : null;

  const { mutate, isPending } = useCreateMultipleTeams();

  const unselected = useMemo(
    () =>
      players.filter(
        (p) => !teams.some((t) => t.players.some((tp) => tp.id === p.id)),
      ),
    [players, teams],
  );
  const q = query.trim().toLowerCase();
  const visible = q
    ? unselected.filter((p) => p.name.toLowerCase().includes(q))
    : unselected;

  // Everyone stays in the pool; when sorted, players without recent matches get 0 and go last.
  useEffect(() => {
    if (!isFetched) return;
    if (!isSorted) return setPlayers(normalPlayers);
    const points = new Map(sortedPlayers.map((p) => [p.id, p.points]));
    setPlayers(
      normalPlayers
        .map((p) => ({ ...p, points: points.get(p.id) ?? 0 }))
        .sort((a, b) => b.points - a.points),
    );
    // Players already placed in a team get their points too.
    setTeams((prev) =>
      prev.map((t) => ({
        ...t,
        players: t.players.map((p) => ({
          ...p,
          points: points.get(p.id) ?? 0,
        })),
      })),
    );
  }, [isFetched, isSorted, normalPlayers, sortedPlayers]);

  const updateTeam = (index: number, fn: (t: TeamState) => TeamState) =>
    setTeams((prev) => prev.map((t, i) => (i === index ? fn(t) : t)));

  const addTo = (index: number, player: BuilderPlayer) =>
    updateTeam(index, (t) => ({ ...t, players: [...t.players, player] }));

  const remove = (index: number, playerId: string) =>
    updateTeam(index, (t) => ({
      ...t,
      players: t.players.filter((p) => p.id !== playerId),
    }));

  const makeCaptain = (index: number, playerId: string) =>
    updateTeam(index, (t) => {
      const captain = t.players.find((p) => p.id === playerId);
      if (!captain) return t;
      return {
        ...t,
        players: [captain, ...t.players.filter((p) => p.id !== playerId)],
      };
    });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const payload = teams.map((team) => ({
      name: team.name.trim(),
      playerIds: team.players.map((p) => p.id),
      captain: team.players[0]?.id,
    }));
    if (payload.some((t) => !t.playerIds.length))
      return toastError(new Error("Each team needs at least one player"));
    if (payload.some((t) => !t.name))
      return toastError(new Error("Each team needs a name"));

    mutate(payload, {
      onError: (error) => toastError(error),
      onSuccess: () => {
        toast.success("Teams created");
        setOpen(false);
        setTeams(EMPTY_TEAMS);
        setQuery("");
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Wand2 className="mr-1.5 size-4" /> Build teams
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-0 p-0 sm:max-w-2xl sm:p-0">
        <DialogHeader className="border-b p-4">
          <DialogTitle>Build teams</DialogTitle>
          <DialogDescription>Send each player to a team.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col">
          <div className="space-y-4 p-4">
            <ul className="grid grid-cols-2 gap-2 sm:gap-3">
              {teams.map((team, index) => (
                <TeamContainer
                  key={index}
                  index={index}
                  team={team}
                  showPoints={isSorted}
                  winChance={winPercentages?.[index]}
                  onRename={(name) =>
                    updateTeam(index, (t) => ({ ...t, name }))
                  }
                  onRemove={(id) => remove(index, id)}
                  onMakeCaptain={(id) => makeCaptain(index, id)}
                />
              ))}
            </ul>

            <section>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">
                  Players{" "}
                  <span className="font-normal text-muted-foreground">
                    ({unselected.length} left)
                  </span>
                </h3>
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={isSorted ? "secondary" : "outline"}
                    className="h-8 px-2.5 text-xs"
                    disabled={isSorting || isSorted}
                    onClick={() => {
                      setSortPlayers(true);
                      sort();
                    }}
                  >
                    {isSorting ? (
                      <Loader2 className="mr-1 size-3.5 animate-spin" />
                    ) : (
                      <TrendingUp className="mr-1 size-3.5" />
                    )}
                    {isSorted ? "By form" : "Sort by form"}
                  </Button>
                </div>
              </div>

              {players.length > 6 && !!unselected.length && (
                <div className="relative mb-2">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search players"
                    aria-label="Search players"
                    className="h-9 pl-8"
                  />
                </div>
              )}

              {isLoading && !players.length ? (
                <div className="flex items-center gap-2 rounded-lg bg-muted p-4 text-xs">
                  <Loader2 className="size-3 animate-spin" /> Loading players
                </div>
              ) : unselected.length ? (
                <ul className="max-h-64 divide-y overflow-y-auto overscroll-contain rounded-lg border">
                  {visible.map((player) => (
                    <li
                      key={player.id}
                      className="flex items-center gap-1.5 py-1 pl-3 pr-1"
                    >
                      <span className="flex min-w-0 flex-1 items-center gap-1 text-sm">
                        <span className="truncate">{player.name}</span>
                        <CapBadge playerId={player.id} />
                        {isSorted && (
                          <span className="ml-0.5 shrink-0 text-xs tabular-nums text-muted-foreground">
                            {Math.round(player.points ?? 0)} pts
                          </span>
                        )}
                      </span>
                      {teams.map((team, index) => (
                        <Button
                          key={index}
                          type="button"
                          size="sm"
                          variant="outline"
                          className={cn(
                            "h-7 max-w-[6.5rem] shrink-0 gap-1 px-2 text-xs",
                            index === 0
                              ? "border-primary/40 text-primary hover:bg-primary/10"
                              : "border-amber-500/40 text-amber-600 hover:bg-amber-500/10 dark:text-amber-400",
                          )}
                          onClick={() => addTo(index, player)}
                          aria-label={`Add ${player.name} to ${team.name}`}
                        >
                          <ArrowRight className="size-3 shrink-0" />
                          <span className="truncate">
                            {abbreviateEntity(team.name) || `T${index + 1}`}
                          </span>
                        </Button>
                      ))}
                    </li>
                  ))}
                  {!visible.length && (
                    <li className="py-4 text-center text-sm text-muted-foreground">
                      No players match &ldquo;{query}&rdquo;
                    </li>
                  )}
                </ul>
              ) : (
                <p className="rounded-lg border border-dashed py-4 text-center text-sm text-muted-foreground">
                  {players.length
                    ? "Everyone has a team."
                    : "No players yet. Add players first."}
                </p>
              )}
            </section>
          </div>

          <DialogFooter className="sticky bottom-0 border-t bg-background p-4">
            <LoadingButton
              type="submit"
              className="w-full sm:w-auto"
              loading={isPending}
            >
              Create teams
            </LoadingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default TeamBuilder;
