import { useMemo, useState } from "react";

import { Loader2, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";

import { useUpdateMatchSquads } from "@/api-hooks/use-matches";
import { useCreatePlayer, usePlayers } from "@/api-hooks/use-players";
import { heldTo, type Ball, type Lineup } from "@/lib/scoring";
import type { MatchExtended } from "@/types";

import PlayerRow from "@/features/match/players-selection/player-row";

import TeamSelect from "./team-select";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

type Team = MatchExtended["teams"][number];

interface EditSquadsDialogProps {
  match: MatchExtended;
  /** The side batting now, shown first. */
  battingId: string;
  balls: Ball[];
  /** The innings being played. */
  innings: number;
  lineup: Lineup;
  onClose: () => void;
}

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

/** Who's in each side of a match under way, as in the apps. Mount it fresh each time: it keeps the squads as they were when opened. */
function EditSquadsDialog({ match, battingId, balls, innings, lineup, onClose }: EditSquadsDialogProps) {
  const { players: everyone, isLoading: isFetching } = usePlayers();
  const isLoading = isFetching && !everyone.length;
  const { mutateAsync: createPlayer, isPending: isCreating } = useCreatePlayer();
  const { mutateAsync: saveSquads, isPending: isSaving } = useUpdateMatchSquads();

  const [teams] = useState<Team[]>(match.teams);
  const [teamId, setTeamId] = useState(battingId);
  const [squads, setSquads] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(match.teams.map((t) => [t.id, t.players.map((p) => p.id)])),
  );
  const [query, setQuery] = useState("");
  const [added, setAdded] = useState<{ id: string; name: string }[]>([]);

  const team = teams.find((t) => t.id === teamId) ?? teams[0];
  const selected = squads[team.id];

  // Whoever has played for this side stays in its squad, or their balls would have no player.
  const played = useMemo(
    () => new Set(heldTo(teams.indexOf(team), balls, lineup, innings)),
    [balls, lineup, innings, teams, team],
  );

  const other = teams.find((t) => t.id !== team.id);

  const list = useMemo(() => {
    const start = new Set(team.players.map((p) => p.id));
    const theirs = new Set(other ? squads[other.id] : []);
    const known = new Set(everyone.map((p) => p.id));
    const extra = [...teams.flatMap((t) => t.players), ...added].filter((p) => !known.has(p.id));
    const place = (id: string) => (start.has(id) ? 0 : theirs.has(id) ? 2 : 1);
    return (
      [...new Map([...everyone, ...extra].map((p) => [p.id, p])).values()]
        // The squad first, as it was when opened, so rows don't jump while tapping. The other side last.
        .sort((a, b) => place(a.id) - place(b.id))
    );
  }, [everyone, added, team, teams, other, squads]);

  const q = query.trim().toLowerCase();
  const visible = q ? list.filter((p) => p.name.toLowerCase().includes(q)) : list;
  const exactMatch = [...everyone, ...added].some((p) => p.name.toLowerCase() === q);
  const isLocked = (id: string) => selected.includes(id) && played.has(id) && team.players.some((p) => p.id === id);

  /** Picking someone from the other side moves them over. */
  function toggle(id: string) {
    if (isLocked(id)) return;
    const joining = !selected.includes(id);
    setSquads((s) => ({
      ...s,
      [team.id]: joining ? [...s[team.id], id] : s[team.id].filter((i) => i !== id),
      ...(joining && other && { [other.id]: s[other.id].filter((i) => i !== id) }),
    }));
  }

  function tagOf(id: string) {
    if (isLocked(id)) return "Played";
    return other && squads[other.id].includes(id) ? `In ${other.name}` : undefined;
  }

  async function handleCreatePlayer() {
    const name = query.trim();
    if (!name || exactMatch || isCreating) return;
    try {
      const created = await createPlayer({ name });
      setAdded((prev) => [...prev, created]);
      setSquads((s) => ({ ...s, [team.id]: [...s[team.id], created.id] }));
      setQuery("");
    } catch {
      toast.error("Couldn't add the player. Try again.");
    }
  }

  async function handleSave() {
    const empty = teams.find((t) => !squads[t.id].length);
    if (empty) return toast.error(`Pick at least one player for ${empty.name}`);
    const changed = teams.filter(
      (t) =>
        !sameIds(
          squads[t.id],
          t.players.map((p) => p.id),
        ),
    );
    try {
      if (changed.length)
        await saveSquads({ id: match.id, teams: changed.map((t) => ({ id: t.id, playerIds: squads[t.id] })) });
      onClose();
    } catch {
      toast.error("Couldn't save the squads. Try again.");
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent removeCloseButton className="flex flex-col gap-0 overflow-hidden p-0 sm:p-0">
        <DialogHeader className="space-y-3 border-b px-4 py-3 text-left">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <DialogTitle className="text-lg">Edit squads</DialogTitle>
              <DialogDescription>
                {team.name} · {selected.length} player{selected.length === 1 ? "" : "s"}
              </DialogDescription>
            </div>
            <Button variant="ghost" size="icon" className="-mr-2 shrink-0" aria-label="Close" onClick={onClose}>
              <X className="size-5" />
            </Button>
          </div>
          <TeamSelect
            stretch
            value={team.id}
            onChange={(id) => {
              setTeamId(id);
              setQuery("");
            }}
            options={teams}
          />
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search or add a player"
              aria-label="Search or add a player"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                if (visible.length === 1) {
                  toggle(visible[0].id);
                  setQuery("");
                } else handleCreatePlayer();
              }}
              className="pl-11"
            />
          </div>
        </DialogHeader>

        <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3">
          {q && !exactMatch && (
            <li>
              <button
                type="button"
                disabled={isCreating}
                onClick={handleCreatePlayer}
                className="flex w-full items-center gap-3 rounded-2xl border border-dashed px-3 py-2 text-left text-sm transition-colors hover:bg-muted/60"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  {isCreating ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                </span>
                <span className="min-w-0 truncate">
                  Add <span className="font-semibold">“{query.trim()}”</span> as a new player
                </span>
              </button>
            </li>
          )}
          {isLoading
            ? Array.from({ length: 10 }, (_, i) => (
                <li key={i}>
                  <Skeleton className="h-14 w-full rounded-2xl" />
                </li>
              ))
            : visible.map((player) => (
                <li key={player.id}>
                  <PlayerRow
                    playerId={player.id}
                    name={player.name}
                    selected={selected.includes(player.id)}
                    disabled={isLocked(player.id)}
                    tag={tagOf(player.id)}
                    onClick={() => toggle(player.id)}
                  />
                </li>
              ))}
          {!isLoading && q && !visible.length && (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">No players match “{query.trim()}”</li>
          )}
        </ul>

        <DialogFooter className="flex-row gap-2 border-t p-3">
          <Button variant="secondary" className="w-full" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving} className="w-full">
            {isSaving ? <Loader2 className="size-4 animate-spin" /> : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default EditSquadsDialog;
