import { useEffect, useRef, useState } from "react";

import { Link } from "@tanstack/react-router";

import { Player } from "@prisma/client";
import { useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { Users } from "lucide-react";
import { useQueryState, parseAsInteger, parseAsString } from "nuqs";
import { toast } from "sonner";

import { useHistory } from "@/api-hooks/use-history";
import { getTeamsQueryOptions } from "@/api-hooks/use-teams";
import { teamRecordsOf } from "@/lib/history";
import { useCanEdit } from "@/lib/hooks/use-can-edit";
import { useDeleteTeam, usePlayers, useTeams } from "@/lib/hooks";
import { UpdateTeamSchema } from "@/lib/validation/team";
import { TeamWithPlayers } from "@/types";

import AddTeam from "@/features/teams/add-team";

import AlertNote from "@/components/alert-note";
import {
  ListSkeleton,
  ListEmpty,
  ListFooter,
  ListToolbar,
  NoResults,
  SearchInput,
  SharedViewBanner,
  SortSelect,
} from "@/components/list-page";
import SquadHeader from "@/components/squad-header";
import { buttonVariants } from "@/components/ui/button";

import AddUpdateTeamDialog from "./add-update-team-dialog";
import TeamBuilder from "./team-builder";
import TeamCard from "./team-card";
import TeamPlayers from "./team-players";
import TeamSkeleton from "./skeleton";

const PAGE_SIZES = [10, 20, 50];
const GRID = "bleed grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4";

function TeamList({
  userRef,
  sharedName,
}: {
  userRef: string | null;
  sharedName?: string | null;
}) {
  const qc = useQueryClient();
  const { canEdit } = useCanEdit();
  const { data: history } = useHistory();
  const records = history && teamRecordsOf(history);

  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const [pageSize, setPageSize] = useQueryState(
    "pageSize",
    parseAsInteger.withDefault(20),
  );
  const [sort, setSort] = useQueryState(
    "sort",
    parseAsString.withDefault("desc"),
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

  const { teams, teamsCount, isLoading } = useTeams({
    page: String(page),
    pageSize: String(pageSize),
    sort,
    search,
    userRef,
  });
  const { mutate: deleteMutate, isPending } = useDeleteTeam();
  // Only needed to guide first-time users (no players → no teams).
  const { playersCount, isLoading: playersLoading } = usePlayers(userRef ? { userRef } : {});

  const [teamToDelete, setTeamToDelete] = useState<string | undefined>();
  const [teamToUpdate, setTeamToUpdate] = useState<
    (UpdateTeamSchema & { matchId: string | null }) | undefined
  >();
  const [showingTeam, setShowingTeam] = useState<
    | { name: string; players: Player[]; captainId: string | null }
    | undefined
  >(undefined);
  const [openTeam, setOpenTeam] = useState(false);

  const totalPages = Math.max(1, Math.ceil(teamsCount / pageSize));

  const prefetchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handlePrefetchEnter(p: number) {
    prefetchTimer.current = setTimeout(() => {
      if (p < 1 || p > totalPages) return;
      qc.prefetchQuery(
        getTeamsQueryOptions({
          page: String(p),
          pageSize: String(pageSize),
          sort,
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

  function handleDelete(id: string) {
    setTeamToDelete(id);
    deleteMutate(id, {
      onError: (err) =>
        toast.error((axios.isAxiosError(err) && err.response?.data?.error) || "Couldn't delete the team. Try again."),
      onSettled() {
        setTeamToDelete(undefined);
      },
    });
  }

  function handleUpdateClick(team: TeamWithPlayers) {
    setTeamToUpdate({
      playerIds: team.players?.map((player) => player.id) ?? [],
      ...team,
    });
  }

  const isEmpty = !isLoading && !teams.length;

  return (
    <div className="w-full">
      <SquadHeader
        actions={
          canEdit && (
            <>
              <TeamBuilder />
              <AddTeam />
            </>
          )
        }
      />
      {userRef && <SharedViewBanner name={sharedName} editable={canEdit} />}

      {(isLoading || teams.length > 0 || search) && (
        <ListToolbar>
          <SearchInput
            placeholder="Search teams"
            value={inputSearch}
            onChange={setInputSearch}
          />
          <SortSelect
            value={sort}
            onChange={(v) => {
              setSort(v);
              setPage(1);
            }}
          />
        </ListToolbar>
      )}

      {isLoading && !teams.length ? (
        <ListSkeleton
          count={Math.min(pageSize, 8)}
          className={GRID}
          item={() => <TeamSkeleton />}
        />
      ) : isEmpty && search ? (
        <NoResults query={search} onClear={() => setInputSearch("")} />
      ) : isEmpty ? (
        <ListEmpty
          icon={Users}
          title={!canEdit ? "No teams yet" : "Make your first team"}
          description={
            !canEdit
              ? "No teams have been created here yet."
              : !playersLoading && !playersCount
                ? "Teams are built from your players. Add players first, then come back to split them into teams."
                : "Use Build teams to split your players into two sides at once, or add one team at a time."
          }
          action={
            canEdit &&
            !playersLoading &&
            !playersCount && (
              <Link to="/players" search={{ user: userRef ?? undefined }} className={buttonVariants({ variant: "outline" })}>
                Add players
              </Link>
            )
          }
        />
      ) : (
        <>
          <ul className={GRID}>
            {teams.map((team) => (
              <TeamCard
                key={team.id}
                team={team}
                record={records?.get(team.id)}
                setTeamToDelete={setTeamToDelete}
                setShowingTeam={setShowingTeam}
                handleUpdateClick={handleUpdateClick}
                setOpen={setOpenTeam}
              />
            ))}
          </ul>

          <ListFooter
            page={page}
            pageSize={pageSize}
            pageSizes={PAGE_SIZES}
            total={teamsCount}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            onPrefetchEnter={handlePrefetchEnter}
            onPrefetchLeave={handlePrefetchLeave}
          />
        </>
      )}

      {canEdit && (
        <>
          <AddUpdateTeamDialog
            open={!!teamToUpdate}
            setOpen={() =>
              setTeamToUpdate(teamToUpdate ? undefined : teamToUpdate)
            }
            teamToUpdate={teamToUpdate}
          />
          <AlertNote
            open={!!teamToDelete}
            setOpen={() =>
              setTeamToDelete(teamToDelete ? undefined : teamToDelete)
            }
            content="This removes the team for good. Teams that have played a match can't be removed."
            onConfirm={() => teamToDelete && handleDelete(teamToDelete)}
            isLoading={isPending}
          />
        </>
      )}

      <TeamPlayers
        showingTeam={showingTeam}
        open={openTeam}
        onClose={() => {
          setOpenTeam(false);
          setTimeout(() => setShowingTeam(undefined), 200);
        }}
      />
    </div>
  );
}

export default TeamList;
