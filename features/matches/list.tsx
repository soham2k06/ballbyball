import { useEffect, useRef, useState } from "react";

import { Link } from "@tanstack/react-router";

import { useQueryClient } from "@tanstack/react-query";
import { Trophy } from "lucide-react";
import { useQueryState, parseAsInteger, parseAsString } from "nuqs";

import { useCanEdit } from "@/lib/hooks/use-can-edit";
import { useUserRef } from "@/lib/hooks/use-user-ref";

import {
  getMatchesQueryOptions,
  seedMatchDetails,
} from "@/api-hooks/use-matches";
import { useDeleteMatch, useMatches, useTeams } from "@/lib/hooks";
import { UpdateMatchSchema } from "@/lib/validation/match";

import AlertNote from "@/components/alert-note";
import {
  ListSkeleton,
  ListEmpty,
  ListFooter,
  ListPageHeader,
  ListToolbar,
  NoResults,
  SearchInput,
  SortSelect,
  SharedViewBanner,
} from "@/components/list-page";
import { buttonVariants } from "@/components/ui/button";

import Match from "./match-card";
import Start from "./start";
import StartUpdateMatchDialog from "./start-update-dialog";
import MatchSkeleton from "./skeleton";

const PAGE_SIZES = [5, 10, 20, 50];
const GRID = "bleed grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3";

function MatchList({ sharedName }: { sharedName?: string | null }) {
  const qc = useQueryClient();

  const userRef = useUserRef();
  const { canEdit } = useCanEdit();
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const [pageSize, setPageSize] = useQueryState(
    "pageSize",
    parseAsInteger.withDefault(10),
  );
  const [sort, setSort] = useQueryState(
    "sort",
    parseAsString.withDefault("desc"),
  );
  const [search, setSearch] = useQueryState(
    "search",
    parseAsString.withDefault(""),
  );

  // Local input value that debounces into the `search` URL param
  const [inputSearch, setInputSearch] = useState(search);
  useEffect(() => {
    const id = setTimeout(() => {
      setSearch(inputSearch || null);
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputSearch]);

  // Keep inputSearch in sync if the URL param changes externally (e.g. back/forward)
  useEffect(() => {
    setInputSearch(search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const {
    teams,
    isLoading: isTeamsLoading,
    isFetching: isTeamsFetching,
  } = useTeams();
  const { matches, matchesCount, freshSince, isLoading } = useMatches({
    page: String(page),
    pageSize: String(pageSize),
    sort,
    search,
    userRef,
  });
  const { mutate: deleteMutate, isPending: isDeleting } = useDeleteMatch();

  const [matchToUpdate, setMatchToUpdate] = useState<
    (UpdateMatchSchema & { teams: { id: string }[] }) | undefined
  >(undefined);
  const [matchToDelete, setMatchToDelete] = useState<string | null>(null);

  const totalPages = Math.max(1, Math.ceil(matchesCount / pageSize));

  // The latest matches are the likeliest to be opened, so have them ready.
  useEffect(() => {
    if (freshSince) seedMatchDetails(qc, matches.slice(0, 3), freshSince);
  }, [matches, freshSince, qc]);

  const prefetchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handlePrefetchEnter(p: number) {
    prefetchTimer.current = setTimeout(() => {
      if (p < 1 || p > totalPages) return;
      qc.prefetchQuery(
        getMatchesQueryOptions({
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

  const isEmpty = !isLoading && !matches.length;

  return (
    <div className="w-full">
      <ListPageHeader
        title="Matches"
        description={!canEdit ? undefined : "Score live or look back at past games"}
        actions={
          canEdit && (
            <Start
              teams={teams}
              isLoading={isTeamsLoading}
              isFetching={isTeamsFetching}
            />
          )
        }
      />
      {userRef && <SharedViewBanner name={sharedName} editable={canEdit} />}

      {(isLoading || matches.length > 0 || search) && (
        <ListToolbar>
          <SearchInput
            placeholder="Search matches"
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

      {isLoading && !matches.length ? (
        <ListSkeleton
          count={Math.min(pageSize, 6)}
          className={GRID}
          item={() => <MatchSkeleton />}
        />
      ) : isEmpty && search ? (
        <NoResults query={search} onClear={() => setInputSearch("")} />
      ) : isEmpty ? (
        <ListEmpty
          icon={Trophy}
          title={!canEdit ? "No matches yet" : "Start your first match"}
          description={
            !canEdit
              ? "Nothing has been scored here yet."
              : teams.length < 2
                ? "You need two teams to start a match. Add players, make teams, then come back here."
                : "Pick two teams, set the overs and start scoring ball by ball."
          }
          action={
            canEdit &&
            !isTeamsLoading &&
            teams.length < 2 && (
              <Link to="/teams" search={{ user: userRef ?? undefined }} className={buttonVariants({ variant: "outline" })}>
                Create teams
              </Link>
            )
          }
        />
      ) : (
        <>
          <ul className={GRID}>
            {matches.map((match) => (
              <Match
                key={match.id}
                match={match}
                setMatchToDelete={setMatchToDelete}
                setMatchToUpdate={setMatchToUpdate}
              />
            ))}
          </ul>

          <ListFooter
            page={page}
            pageSize={pageSize}
            pageSizes={PAGE_SIZES}
            total={matchesCount}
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
          <StartUpdateMatchDialog
            open={!!matchToUpdate}
            setOpen={() => setMatchToUpdate(undefined)}
            matchToUpdate={matchToUpdate}
            teams={teams}
            isTeamsFetching={isTeamsFetching ?? false}
          />
          <AlertNote
            open={!!matchToDelete}
            setOpen={() =>
              setMatchToDelete(matchToDelete ? null : matchToDelete)
            }
            onConfirm={() => matchToDelete && deleteMutate(matchToDelete)}
            content="Removing matches will lead to removing all team and player stats connected with the match. Do you still want to continue?"
            isLoading={isDeleting}
          />
        </>
      )}
    </div>
  );
}

export default MatchList;
