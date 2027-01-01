import { useState } from "react";

import { Link } from "@tanstack/react-router";

import { CirclePlus } from "lucide-react";

import { useUserRef } from "@/lib/hooks/use-user-ref";
import { TeamWithPlayers } from "@/types";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import StartMatchDialog from "./start-update-dialog";

function StartMatchButton({
  teams,
  isLoading,
  isFetching,
}: {
  teams: TeamWithPlayers[];
  isLoading: boolean;
  isFetching: boolean;
}) {
  const userRef = useUserRef();
  const [open, setOpen] = useState(false);

  const [showCreateTeam, setShowCreateTeam] = useState(false);

  function handleStartButtonClick() {
    if (teams.length < 2) setShowCreateTeam(true);
    else setOpen(true);
  }

  return (
    <>
      <Button
        onClick={handleStartButtonClick}
        // Too few teams might just be an old list that is still refreshing.
        disabled={isLoading && teams.length < 2}
        size="lg"
        className="w-full gap-2 sm:w-auto"
      >
        <CirclePlus className="size-5" /> New match
      </Button>

      <StartMatchDialog
        open={open}
        setOpen={setOpen}
        teams={teams}
        isTeamsFetching={isFetching}
      />

      <Dialog open={showCreateTeam} onOpenChange={setShowCreateTeam}>
        <DialogContent>
          <DialogHeader className="mb-4">
            <DialogTitle>Add teams first</DialogTitle>
            <DialogDescription>
              To start a match, you&apos;ll need to create a team first.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowCreateTeam(false)}>
              Close
            </Button>
            <Link to="/teams" search={{ user: userRef ?? undefined }} className={buttonVariants()}>
              Create team
            </Link>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default StartMatchButton;
