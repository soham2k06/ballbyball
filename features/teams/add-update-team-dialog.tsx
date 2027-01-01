import { FormEvent, useEffect, useState } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { Crown, Search } from "lucide-react";
import { useForm } from "react-hook-form";

import { usePlayers } from "@/api-hooks/use-players";
import { useCreateTeam, useUpdateTeam } from "@/lib/hooks";
import { cn, toastIfRenamed } from "@/lib/utils";
import {
  CreateTeamSchema,
  UpdateTeamSchema,
  createTeamSchema,
} from "@/lib/validation/team";
import { OverlayStateProps } from "@/types";

import AlertNote from "@/components/alert-note";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import LoadingButton from "@/components/ui/loading-button";
import { Skeleton } from "@/components/ui/skeleton";
import CapBadge from "@/components/cap-badge";

interface AddUpdateTeamDialogProps extends OverlayStateProps {
  teamToUpdate?: UpdateTeamSchema & { matchId: string | null };
}

function AddUpdateTeamDialog({
  open,
  setOpen,
  teamToUpdate,
}: AddUpdateTeamDialogProps) {
  const { players, isLoading } = usePlayers();

  const form = useForm<CreateTeamSchema>({
    resolver: zodResolver(createTeamSchema),
    defaultValues: {
      name: "",
      playerIds: [],
      captain: "",
    },
  });

  const {
    handleSubmit,
    control,
    watch,
    reset,
    formState: { isDirty, dirtyFields },
  } = form;

  const [showAlert, setShowAlert] = useState<boolean>(false);

  const { mutate: createMutate, isPending: isCreating } = useCreateTeam();
  const { mutate: updateMutate, isPending: isUpdating } = useUpdateTeam();

  const isPending = isCreating || isUpdating;

  function onSubmit(data: CreateTeamSchema) {
    if (teamToUpdate) {
      updateMutate(
        { id: teamToUpdate.id, ...data },
        {
          onSuccess: (res) => {
            toastIfRenamed(data.name, res.name);
            reset();
            setOpen(false);
          },
        },
      );
      return;
    }
    createMutate(data, {
      onSuccess: (res) => {
        toastIfRenamed(data.name, res.name);
        reset();
        setOpen(false);
      },
    });
  }

  function handleSubmitOwn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (teamToUpdate && !isDirty) {
      setOpen(false);
      return;
    }

    if (teamToUpdate && dirtyFields.playerIds && teamToUpdate.matchId) {
      setShowAlert(true);
      return;
    }

    handleSubmit(onSubmit)();
  }

  useEffect(() => {
    if (open && teamToUpdate) reset(teamToUpdate);
  }, [open, reset, teamToUpdate]);

  const [query, setQuery] = useState("");
  const visible = query
    ? players.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
    : players;
  const captain = watch("captain");

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) setQuery("");
        }}
      >
        <DialogContent className="flex flex-col gap-0 overflow-hidden p-0 sm:p-0">
          <DialogHeader className="border-b p-4">
            <DialogTitle>{teamToUpdate ? "Edit team" : "Add team"}</DialogTitle>
            <DialogDescription>
              Pick the players, then tap the crown to choose a captain.
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={handleSubmitOwn} className="flex min-h-0 flex-1 flex-col">
              <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
                <FormField
                  control={control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Team name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Sunday Strikers" autoComplete="off" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="playerIds"
                  render={({ field }) => {
                    const toggle = (id: string) => {
                      const on = field.value.includes(id);
                      field.onChange(on ? field.value.filter((v) => v !== id) : [...field.value, id]);
                      if (on && captain === id) form.setValue("captain", "", { shouldDirty: true });
                    };
                    return (
                      <FormItem className="flex min-h-0 flex-1 flex-col">
                        <div className="flex items-center justify-between">
                          <FormLabel>Players</FormLabel>
                          <span className="text-xs tabular-nums text-muted-foreground">
                            {field.value.length} selected
                          </span>
                        </div>
                        {players.length > 8 && (
                          <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              value={query}
                              onChange={(e) => setQuery(e.target.value)}
                              placeholder="Search players"
                              className="pl-9"
                            />
                          </div>
                        )}
                        {isLoading && !players.length ? (
                          <div className="space-y-1.5">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Skeleton key={i} className="h-10 w-full" />
                            ))}
                          </div>
                        ) : !players.length ? (
                          <p className="rounded-xl border border-dashed py-4 text-center text-sm text-muted-foreground">
                            No players yet. Add players first.
                          </p>
                        ) : (
                          <ul className="relative max-h-72 min-h-28 flex-1 divide-y overflow-y-auto overscroll-contain rounded-xl border">
                            {visible.map((player) => {
                              const selected = field.value.includes(player.id);
                              const isCaptain = captain === player.id;
                              return (
                                <li key={player.id} className="flex items-center">
                                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-3 py-2.5">
                                    <Checkbox checked={selected} onCheckedChange={() => toggle(player.id)} />
                                    <span className={cn("truncate text-sm", selected && "font-medium")}>
                                      {player.name}
                                    </span>
                                    <CapBadge playerId={player.id} className="-ml-1.5" />
                                  </label>
                                  {selected && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        form.setValue("captain", isCaptain ? "" : player.id, {
                                          shouldDirty: true,
                                        })
                                      }
                                      className={cn(
                                        "mr-1 flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-medium",
                                        isCaptain
                                          ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                          : "text-muted-foreground/50 hover:text-amber-500",
                                      )}
                                      aria-label={isCaptain ? `${player.name} is captain` : `Make ${player.name} captain`}
                                    >
                                      <Crown className="size-3.5" />
                                      {isCaptain && "Captain"}
                                    </button>
                                  )}
                                </li>
                              );
                            })}
                            {!visible.length && (
                              <li className="py-4 text-center text-sm text-muted-foreground">
                                No players match &ldquo;{query}&rdquo;
                              </li>
                            )}
                          </ul>
                        )}
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />
              </div>

              <DialogFooter className="sticky bottom-0 border-t bg-background p-4">
                <LoadingButton
                  type="submit"
                  className="w-full sm:w-auto"
                  disabled={isPending}
                  loading={isPending}
                >
                  {teamToUpdate
                    ? isPending
                      ? "Saving..."
                      : "Save changes"
                    : isPending
                      ? "Adding..."
                      : "Add team"}
                </LoadingButton>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
      <AlertNote
        open={showAlert}
        setOpen={setShowAlert}
        onConfirm={() => {
          setShowAlert(false);
          handleSubmit(onSubmit)();
        }}
        content="We've noticed that you've changed the players. Replacing or removing existing players may lead to bugs if the match is still ongoing."
      />
    </>
  );
}

export default AddUpdateTeamDialog;
