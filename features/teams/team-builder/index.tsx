import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  Loader2,
  Search,
  TrendingUp,
  Users,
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

/** Who played last time, so the next session starts with them ticked. */
const PRESENT_KEY = "team-builder:present";
const loadPresent = (): string[] => {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(PRESENT_KEY) ?? "[]");
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
};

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
  // "who": tick who's at the ground; "split": send them to teams.
  const [step, setStep] = useState<"who" | "split">("who");
  const [present, setPresent] = useState<Set<string>>(new Set());
  const presentLoaded = useRef(false);

  useEffect(() => {
    if (!isFetched || presentLoaded.current) return;
    presentLoaded.current = true;
    const known = new Set(normalPlayers.map((p) => p.id));
    setPresent(new Set(loadPresent().filter((id) => known.has(id))));
  }, [isFetched, normalPlayers]);

  const togglePresent = (id: string) =>
    setPresent((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  function startSplit() {
    localStorage.setItem(PRESENT_KEY, JSON.stringify([...present]));
    // Anyone unticked since is taken out of the teams too.
    setTeams((prev) =>
      prev.map((t) => ({ ...t, players: t.players.filter((p) => present.has(p.id)) })),
    );
    setQuery("");
    setStep("split");
  }

  const points = (i: 0 | 1) =>
    teams[i].players.reduce((acc, p) => acc + (p.points ?? 0), 0);
  const [p1, p2] = [points(0), points(1)];
  const winPercentages = isSorted && p1 && p2 ? toPercentage(p1, p2) : null;

  const { mutate, isPending } = useCreateMultipleTeams();

  const unselected = useMemo(
    () =>
      players.filter(
        (p) =>
          present.has(p.id) &&
          !teams.some((t) => t.players.some((tp) => tp.id === p.id)),
      ),
    [players, teams, present],
  );
  const q = query.trim().toLowerCase();
  const matches = (p: BuilderPlayer) => !q || p.name.toLowerCase().includes(q);
  const visible = unselected.filter(matches);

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

  const addToBoth = (player: BuilderPlayer) =>
    setTeams((prev) => prev.map((t) => ({ ...t, players: [...t.players, player] })));

  /** From a team's list: also play for the other team, or stop doing so. */
  const toggleBoth = (index: number, player: BuilderPlayer) => {
    const other = 1 - index;
    if (teams[other].players.some((p) => p.id === player.id)) remove(other, player.id);
    else addTo(other, player);
  };

  /** On both rosters: tagged in each team's list. */
  const sharedIds = useMemo(() => {
    const second = new Set(teams[1].players.map((p) => p.id));
    return new Set(teams[0].players.filter((p) => second.has(p.id)).map((p) => p.id));
  }, [teams]);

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
        setStep("who");
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Wand2 className="mr-1.5 size-4" /> Build teams
      </DialogTrigger>
      <DialogContent className="gap-0 p-0 sm:max-w-2xl sm:p-0">
        <DialogHeader className="border-b p-4">
          <DialogTitle>Build teams</DialogTitle>
          <DialogDescription>
            {step === "who" ? "Who's playing today?" : "Send each player to a team."}
          </DialogDescription>
        </DialogHeader>

        {step === "who" ? (
          <div className="flex flex-col">
            <div className="space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">
                  {present.size} playing
                  {present.size % 2 === 1 && (
                    <span className="font-normal text-muted-foreground"> · odd</span>
                  )}
                </h3>
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 px-2.5 text-xs"
                    onClick={() => setPresent(new Set(normalPlayers.map((p) => p.id)))}
                  >
                    All
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 px-2.5 text-xs"
                    disabled={!present.size}
                    onClick={() => setPresent(new Set())}
                  >
                    None
                  </Button>
                </div>
              </div>

              {normalPlayers.length > 12 && (
                <div className="relative">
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

              {isLoading && !normalPlayers.length ? (
                <div className="flex items-center gap-2 rounded-lg bg-muted p-4 text-xs">
                  <Loader2 className="size-3 animate-spin" /> Loading players
                </div>
              ) : normalPlayers.length ? (
                <ul className="grid max-h-[55vh] grid-cols-2 gap-1.5 overflow-y-auto overscroll-contain p-0.5 sm:grid-cols-3">
                  {normalPlayers.filter(matches).map((player) => {
                    const isIn = present.has(player.id);
                    return (
                      <li key={player.id}>
                        <button
                          type="button"
                          aria-pressed={isIn}
                          onClick={() => togglePresent(player.id)}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-sm transition-colors",
                            isIn
                              ? "border-primary bg-primary/10 ring-1 ring-primary"
                              : "text-muted-foreground hover:bg-muted",
                          )}
                        >
                          <span
                            className={cn(
                              "flex size-4 shrink-0 items-center justify-center rounded-full border",
                              isIn && "border-primary bg-primary text-primary-foreground",
                            )}
                          >
                            {isIn && <Check className="size-3" />}
                          </span>
                          <span className={cn("truncate", isIn && "font-medium text-foreground")}>
                            {player.name}
                          </span>
                          <CapBadge playerId={player.id} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="rounded-lg border border-dashed py-4 text-center text-sm text-muted-foreground">
                  No players yet. Add players first.
                </p>
              )}
            </div>

            <DialogFooter className="sticky bottom-0 border-t bg-background p-4">
              <Button
                type="button"
                className="w-full sm:w-auto"
                disabled={present.size < 2}
                onClick={startSplit}
              >
                {present.size < 2 ? "Pick at least 2 players" : `Pick teams · ${present.size}`}
                <ArrowRight className="ml-1.5 size-4" />
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="space-y-4 p-4">
              <ul className="grid grid-cols-2 gap-2 sm:gap-3">
                {teams.map((team, index) => (
                  <TeamContainer
                    key={index}
                    index={index}
                    team={team}
                    showPoints={isSorted}
                    sharedIds={sharedIds}
                    winChance={winPercentages?.[index]}
                    onRename={(name) =>
                      updateTeam(index, (t) => ({ ...t, name }))
                    }
                    onRemove={(id) => remove(index, id)}
                    onMakeCaptain={(id) => makeCaptain(index, id)}
                  otherTeamName={teams[1 - index].name}
                  onToggleBoth={(player) => toggleBoth(index, player)}
                  />
                ))}
              </ul>
              {teams.every((t) => t.players.length > 0) && (
                <p className="-mt-2 text-center text-[11px] text-muted-foreground">
                  Tap a name to have them play for both teams
                </p>
              )}

              <section>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setStep("who");
                    }}
                    className="-ml-1 flex items-center gap-1 rounded-md px-1 py-0.5 text-sm font-semibold hover:bg-muted"
                    aria-label={`${present.size} playing: change who's playing`}
                  >
                    <ChevronLeft className="size-4 text-muted-foreground" />
                    <Users className="size-3.5 text-muted-foreground" />
                    {present.size} playing
                    <span className="font-normal text-muted-foreground">
                      · {unselected.length} left
                    </span>
                  </button>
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

                {unselected.length > 6 && (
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
                    {visible.map((player) => {
                    // An odd number playing leaves one over: offer them to both sides.
                    const leftOver = unselected.length === 1 && present.size % 2 === 1;
                    return (
                      <li key={player.id} className="flex items-stretch">
                        <TeamPickButton
                          side="left"
                          label={abbreviateEntity(teams[0].name) || "T1"}
                          aria-label={`Add ${player.name} to ${teams[0].name}`}
                          onClick={() => addTo(0, player)}
                        />
                        {leftOver ? (
                          <button
                            type="button"
                            onClick={() => addToBoth(player)}
                            className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-2 py-2 text-center hover:bg-muted/60"
                            aria-label={`${player.name} is left over: add to both teams`}
                          >
                            <span className="flex max-w-full items-center gap-1 text-sm">
                              <span className="truncate font-medium">{player.name}</span>
                              <CapBadge playerId={player.id} />
                            </span>
                            <span className="rounded-full bg-foreground px-2 py-0.5 text-[11px] font-semibold text-background">
                              Play for both
                            </span>
                          </button>
                        ) : (
                          <span className="flex min-w-0 flex-1 items-center gap-1 py-2 pl-2.5 pr-1.5 text-sm">
                            <span className="truncate">{player.name}</span>
                            <CapBadge playerId={player.id} />
                            {isSorted && (
                              <span className="ml-auto shrink-0 pl-1 text-xs tabular-nums text-muted-foreground">
                                {Math.round(player.points ?? 0)} pts
                              </span>
                            )}
                          </span>
                        )}
                        <TeamPickButton
                          side="right"
                          label={abbreviateEntity(teams[1].name) || "T2"}
                          aria-label={`Add ${player.name} to ${teams[1].name}`}
                          onClick={() => addTo(1, player)}
                        />
                      </li>
                    );
                  })}
                  {!visible.length && (
                      <li className="py-4 text-center text-sm text-muted-foreground">
                        No players match &ldquo;{query}&rdquo;
                      </li>
                    )}
                  </ul>
                ) : (
                  <p className="rounded-lg border border-dashed py-4 text-center text-sm text-muted-foreground">
                    Everyone playing has a team.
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
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Full-height button flush with the row's edge, pointing at its team's column. */
function TeamPickButton({
  side,
  label,
  onClick,
  "aria-label": ariaLabel,
}: {
  side: "left" | "right";
  label: string;
  onClick: () => void;
  "aria-label": string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={cn(
        "flex w-[72px] shrink-0 items-center justify-center gap-1 px-1.5 text-xs font-medium transition-colors sm:w-20",
        side === "left"
          ? "border-r border-primary/20 bg-primary/5 text-primary hover:bg-primary/15"
          : "border-l border-amber-500/25 bg-amber-500/5 text-amber-600 hover:bg-amber-500/15 dark:text-amber-400",
      )}
    >
      {side === "left" && <ArrowLeft className="size-3 shrink-0" />}
      <span className="truncate">{label}</span>
      {side === "right" && <ArrowRight className="size-3 shrink-0" />}
    </button>
  );
}

export default TeamBuilder;
