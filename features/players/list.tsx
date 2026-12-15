import { useEffect, useRef, useState } from "react";

import { DndContext } from "@dnd-kit/core";
import { SortableContext } from "@dnd-kit/sortable";
import { Player } from "@prisma/client";
import { useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { ArrowUpDown, Loader2, Plus, UserPlus, Users } from "lucide-react";
import { useQueryState, parseAsInteger, parseAsString } from "nuqs";
import { toast } from "sonner";

import { getPlayersQueryOptions } from "@/api-hooks/use-players";
import { useCanEdit } from "@/lib/hooks/use-can-edit";
import { useDeletePlayer, usePlayers, useSortPlayers } from "@/lib/hooks";
import { UpdatePlayerSchema } from "@/lib/validation/player";

import AlertNote from "@/components/alert-note";
import {
  CardGridSkeleton,
  ListEmpty,
  ListFooter,
  ListPageHeader,
  ListToolbar,
  NoResults,
  SearchInput,
  SharedViewBanner,
} from "@/components/list-page";
import { Button } from "@/components/ui/button";

import AddMultiplePlayersDialog from "./add-multiple-player-dialog";
import AddEditPlayerFormDialog from "./add-update-player-dialog";
import PlayerCard from "./player-card";
import PlayerStats from "./stats";
import PlayerMatches from "./stats/player-matches";

const PAGE_SIZES = [10, 20, 50];
const GRID = "grid w-full grid-cols-1 gap-1.5 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4";

type SetPlayers = React.Dispatch<React.SetStateAction<(Player | undefined)[]>>;

function PlayerList({
  userRef,
  sharedName,
}: {
  userRef?: string | null;
  sharedName?: string | null;
}) {
  const qc = useQueryClient();
  const { canEdit } = useCanEdit();

  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const [pageSize, setPageSize] = useQueryState(
    "pageSize",
    parseAsInteger.withDefault(20),
  );
  const [search, setSearch] = useQueryState(
    "search",
    parseAsString.withDefault(""),
  );

  const [inputSearch, setInputSearch] = useState(search);
  useEffect(() => {
    const id = setTimeout(() => {
      setSearch(inputSearch || null);
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputSearch]);
  useEffect(() => {
    setInputSearch(search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const [isSorting, setIsSorting] = useState(false);
  // Set once the user has dragged something, so a refetch can't undo their changes.
  const [orderDirty, setOrderDirty] = useState(false);
  const [playerData, setPlayerData] = useState<Player[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [addMultipleOpen, setAddMultipleOpen] = useState(false);
  const { mutate: deleteMutate } = useDeletePlayer();

  const [playerToDelete, setPlayerToDelete] = useState<string | undefined>();
  const [playerToUpdate, setPlayerToUpdate] = useState<
    UpdatePlayerSchema | undefined
  >();
  const [playerMatchesOpen, setPlayerMatchesOpen] = useState<
    string | undefined
  >();
  const [openedPlayer, setOpenedPlayer] = useState<{
    id: string | undefined;
    name: string | undefined;
  }>();

  const { mutate: sortPlayers, isPending } = useSortPlayers();

  // When sorting, fetch all players so DnD operates on the full list
  const { players, playersCount, isLoading } = usePlayers(
    isSorting
      ? { userRef }
      : { page: String(page), pageSize: String(pageSize), search, userRef },
  );

  useEffect(() => {
    if (!orderDirty) setPlayerData(players as Player[]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [players]);

  function stopSorting() {
    setIsSorting(false);
    setOrderDirty(false);
  }

  function handleSort() {
    if (!orderDirty) return stopSorting();
    sortPlayers(
      { players: playerData },
      {
        onSuccess: () => {
          stopSorting();
          toast.success("Player order saved");
        },
        onError: () => {
          toast.error("Failed to sort players");
        },
      },
    );
  }

  const totalPages = Math.max(1, Math.ceil(playersCount / pageSize));

  const prefetchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handlePrefetchEnter(p: number) {
    prefetchTimer.current = setTimeout(() => {
      if (p < 1 || p > totalPages) return;
      qc.prefetchQuery(
        getPlayersQueryOptions({
          page: String(p),
          pageSize: String(pageSize),
          search,
          userRef,
        }),
      );
    }, 100);
  }

  function handlePrefetchLeave() {
    if (prefetchTimer.current) {
      clearTimeout(prefetchTimer.current);
      prefetchTimer.current = null;
    }
  }

  const isEmpty = !isLoading && !playerData.length;
  const sortLoading = isSorting && isLoading;

  const list = (
    <DndContext
      onDragEnd={(e) => {
        if (!isSorting) return;
        const target = e.over?.id as string;
        const from = e.active?.id as string;
        if (!from || !target || from === target) return;
        setOrderDirty(true);
        setPlayerData((prevData) => {
          const targetIndex = prevData.findIndex((player) => player?.id === target);
          const fromIndex = prevData.findIndex((player) => player?.id === from);
          if (targetIndex === -1 || fromIndex === -1) return prevData;
          const next = [...prevData];
          const [moved] = next.splice(fromIndex, 1);
          next.splice(targetIndex, 0, moved);
          return next.map((player, index) => ({ ...player, order: index + 1 }));
        });
      }}
    >
      <SortableContext items={playerData}>
        <ul className={GRID}>
          {playerData.map((player, i) => (
            <PlayerCard
              isSorting={isSorting}
              position={i + 1}
              key={player.id}
              player={player}
              setPlayerToDelete={setPlayerToDelete}
              setPlayerToUpdate={setPlayerToUpdate}
              setOpenedPlayer={setOpenedPlayer}
              setPlayerMatchesOpen={setPlayerMatchesOpen}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );

  return (
    <>
      <div className="w-full">
        <ListPageHeader
          title="Players"
          description={userRef ? "Tap a player to see their stats" : "Tap a player to see their stats and matches"}
          actions={
            canEdit &&
            !isSorting && (
              <>
                <Button onClick={() => setAddOpen(true)}>
                  <Plus className="mr-1.5 size-4" /> Add player
                </Button>
                <Button variant="outline" onClick={() => setAddMultipleOpen(true)}>
                  <UserPlus className="mr-1.5 size-4" /> Add multiple
                </Button>
              </>
            )
          }
        />
        {userRef && <SharedViewBanner name={sharedName} editable={canEdit} />}

        {isSorting ? (
          <div className="sticky top-2 z-20 mb-4 flex flex-col gap-3 rounded-xl border border-primary/30 bg-background/95 p-3 shadow-sm backdrop-blur sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm">
              <p className="font-semibold">Reorder players</p>
              <p className="text-muted-foreground">
                Drag players into the order you want. This order is used everywhere players are listed.
              </p>
            </div>
            <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
              <Button variant="outline" onClick={stopSorting} disabled={isPending}>
                Cancel
              </Button>
              <Button onClick={handleSort} disabled={isPending || sortLoading}>
                {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                Save order
              </Button>
            </div>
          </div>
        ) : (
          (isLoading || playerData.length > 0 || search) && (
            <ListToolbar>
              <SearchInput
                placeholder="Search players"
                value={inputSearch}
                onChange={setInputSearch}
              />
              {canEdit && (isLoading || playersCount > 1) && (
                <Button
                  variant="outline"
                  className="w-full sm:w-auto"
                  disabled={isLoading}
                  onClick={() => {
                    setInputSearch("");
                    setIsSorting(true);
                  }}
                >
                  <ArrowUpDown className="mr-1.5 size-4" /> Reorder
                </Button>
              )}
            </ListToolbar>
          )
        )}

        {(isLoading && !playerData.length) || sortLoading ? (
          <CardGridSkeleton
            count={Math.min(pageSize, 12)}
            className={GRID}
            itemClassName="h-[42px] !rounded-lg"
          />
        ) : isEmpty && search ? (
          <NoResults query={search} onClear={() => setInputSearch("")} />
        ) : isEmpty ? (
          <ListEmpty
            icon={Users}
            title={!canEdit ? "No players yet" : "Add your players"}
            description={
              !canEdit
                ? "No players have been added here yet."
                : "Start with everyone who plays. Next you'll split them into teams, then start a match."
            }
            action={
              canEdit && (
                <>
                  <Button onClick={() => setAddOpen(true)}>
                    <Plus className="mr-1.5 size-4" /> Add player
                  </Button>
                  <Button variant="outline" onClick={() => setAddMultipleOpen(true)}>
                    <UserPlus className="mr-1.5 size-4" /> Add multiple
                  </Button>
                </>
              )
            }
          />
        ) : (
          list
        )}

        {!isSorting && playerData.length > 0 && (
          <ListFooter
            page={page}
            pageSize={pageSize}
            pageSizes={PAGE_SIZES}
            total={playersCount}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            onPrefetchEnter={handlePrefetchEnter}
            onPrefetchLeave={handlePrefetchLeave}
          />
        )}
      </div>

      {canEdit && (
        <>
          <AddEditPlayerFormDialog
            open={addOpen}
            setOpen={setAddOpen}
            setPlayerData={setPlayerData as SetPlayers}
          />
          <AddMultiplePlayersDialog
            open={addMultipleOpen}
            setOpen={setAddMultipleOpen}
            setPlayerData={setPlayerData as SetPlayers}
          />
          <AddEditPlayerFormDialog
            open={!!playerToUpdate}
            setOpen={() =>
              setPlayerToUpdate(playerToUpdate ? undefined : playerToUpdate)
            }
            setPlayerData={setPlayerData as SetPlayers}
            playerToUpdate={playerToUpdate}
          />
          <AlertNote
            open={!!playerToDelete}
            setOpen={() =>
              setPlayerToDelete(playerToDelete ? undefined : playerToDelete)
            }
            noLoading
            content="Delete this player? Players who have played in a match can't be deleted."
            onConfirm={() => {
              if (playerToDelete) {
                setPlayerData((prevData) =>
                  prevData.filter((player) => player?.id !== playerToDelete),
                );

                deleteMutate(playerToDelete, {
                  onError: (err) => {
                    setPlayerData(
                      (prevData) =>
                        [
                          ...prevData,
                          playerData.find(
                            (player) => player?.id === playerToDelete,
                          ),
                        ] as Player[],
                    );
                    toast.error(
                      axios.isAxiosError(err) && err.response?.data?.error
                        ? err.response.data.error
                        : "Failed to delete player",
                    );
                  },
                });
              }
            }}
          />
        </>
      )}
      <PlayerStats
        openedPlayer={openedPlayer}
        setOpenedPlayer={() => setOpenedPlayer(undefined)}
        onShowMatches={(id) => setPlayerMatchesOpen(id)}
      />
      <PlayerMatches
        playerId={playerMatchesOpen}
        setPlayerMatchesOpen={() => setPlayerMatchesOpen(undefined)}
      />
    </>
  );
}

export default PlayerList;
