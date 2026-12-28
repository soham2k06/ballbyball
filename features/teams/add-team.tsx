import { useState } from "react";

import { Link } from "@tanstack/react-router";

import { Plus } from "lucide-react";

import { usePlayers } from "@/api-hooks/use-players";
import { useUserRef } from "@/lib/hooks/use-user-ref";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import CreateTeamDialog from "./add-update-team-dialog";

function AddTeamButton() {
  const userRef = useUserRef();
  const { players = [], isLoading } = usePlayers();

  const [open, setOpen] = useState(false);

  const [showCreatePlayer, setShowCreatePlayer] = useState(false);

  function handleAddTeamClick() {
    if (!players.length) setShowCreatePlayer(true);
    else setOpen(true);
  }

  return (
    <>
      <Button variant="outline" onClick={handleAddTeamClick} disabled={isLoading && !players.length}>
        <Plus className="mr-1.5 size-4" /> Add team
      </Button>

      <CreateTeamDialog open={open} setOpen={setOpen} />

      <Dialog open={showCreatePlayer} onOpenChange={setShowCreatePlayer}>
        <DialogContent>
          <DialogHeader className="mb-4">
            <DialogTitle>Add players first</DialogTitle>
            <DialogDescription>
              To add a team, you&apos;ll need to add players first.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowCreatePlayer(false)}>
              Close
            </Button>
            <Link to="/players" search={{ user: userRef ?? undefined }} className={buttonVariants()}>
              Add players
            </Link>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default AddTeamButton;
