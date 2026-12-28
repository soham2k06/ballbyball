import { useEffect, useMemo, useState } from "react";

import { Loader2, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";

import { useCreatePlayer, usePlayers, useUpdateTeam } from "@/lib/hooks";
import type { PlayerSimplified } from "@/types";

import PlayerRow from "@/features/match/players-selection/player-row";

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

interface UpdateTeamPlayersDialogProps {
  open: boolean;
  // eslint-disable-next-line no-unused-vars
  setOpen: (open: boolean) => void;
  team: { id: string; name: string; players: PlayerSimplified[]; captain?: string | null };
}

function UpdateTeamPlayersDialog({
  open,
  setOpen,
  team,
}: UpdateTeamPlayersDialogProps) {
  const { players: cachedPlayers, isLoading: isFetching } = usePlayers();
  const isLoading = isFetching && !cachedPlayers.length;
  const { mutateAsync: createPlayerAsync, isPending: isCreatingPlayer } =
    useCreatePlayer();
  const { mutate: updateTeamMutate, isPending: isSaving } = useUpdateTeam();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [extraPlayers, setExtraPlayers] = useState<{ id: string; name: string }[]>([]);

  const initialIds = useMemo(() => new Set(team.players.map((p) => p.id)), [team.players]);
  // Squad members first (by the squad as it was when opened, so rows don't jump while toggling).
  const allPlayers = useMemo(
    () =>
      [...cachedPlayers, ...extraPlayers.filter((p) => !cachedPlayers.find((cp) => cp.id === p.id))].sort(
        (a, b) => Number(initialIds.has(b.id)) - Number(initialIds.has(a.id)),
      ),
    [cachedPlayers, extraPlayers, initialIds],
  );

  const q = query.trim().toLowerCase();
  const visible = q ? allPlayers.filter((p) => p.name.toLowerCase().includes(q)) : allPlayers;
  const exactMatch = allPlayers.some((p) => p.name.toLowerCase() === q);

  useEffect(() => {
    if (!open) return;
    setSelectedIds(team.players.map((p) => p.id));
    setQuery("");
    setExtraPlayers([]);
  }, [open, team]);

  function togglePlayer(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  }

  async function handleCreatePlayer() {
    const name = query.trim();
    if (!name || exactMatch) return;
    try {
      const created = await createPlayerAsync({ name });
      setExtraPlayers((prev) => [...prev, created]);
      setSelectedIds((prev) => [...prev, created.id]);
      setQuery("");
    } catch {
      // error surfaced by mutation
    }
  }

  function handleSave() {
    if (!selectedIds.length) {
      toast.error("Pick at least one player");
      return;
    }
    updateTeamMutate(
      {
        id: team.id,
        name: team.name,
        playerIds: selectedIds,
        captain: team.captain ?? null,
      },
      {
        onSuccess: () => setOpen(false),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent removeCloseButton className="flex flex-col gap-0 overflow-hidden p-0 sm:p-0">
        <DialogHeader className="space-y-3 border-b px-4 py-3 text-left">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <DialogTitle className="truncate text-lg">{team.name}</DialogTitle>
              <DialogDescription>
                {selectedIds.length} player{selectedIds.length === 1 ? "" : "s"} in the squad
              </DialogDescription>
            </div>
            <Button variant="ghost" size="icon" className="-mr-2 shrink-0" aria-label="Close" onClick={() => setOpen(false)}>
              <X className="size-5" />
            </Button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search or add a player"
              aria-label="Search or add a player"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                if (visible.length === 1) {
                  togglePlayer(visible[0].id);
                  setQuery("");
                } else handleCreatePlayer();
              }}
              className="h-10 pl-9"
            />
          </div>
        </DialogHeader>

        <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3">
          {q && !exactMatch && (
            <li>
              <button
                type="button"
                disabled={isCreatingPlayer}
                onClick={handleCreatePlayer}
                className="flex w-full items-center gap-3 rounded-xl border border-dashed px-3 py-2 text-left text-sm transition-colors hover:bg-muted/60"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  {isCreatingPlayer ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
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
                  <Skeleton className="h-12 w-full rounded-xl" />
                </li>
              ))
            : visible.map((player) => (
                <li key={player.id}>
                  <PlayerRow
                    name={player.name}
                    selected={selectedIds.includes(player.id)}
                    onClick={() => togglePlayer(player.id)}
                  />
                </li>
              ))}
          {!isLoading && q && !visible.length && (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">No players match “{query.trim()}”</li>
          )}
        </ul>

        <DialogFooter className="flex-row gap-2 border-t p-3">
          <Button variant="secondary" className="h-11 w-full rounded-xl" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving} className="h-11 w-full rounded-xl">
            {isSaving ? <Loader2 className="size-4 animate-spin" /> : "Save squad"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default UpdateTeamPlayersDialog;
