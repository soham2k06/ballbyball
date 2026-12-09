import { useEffect, useRef } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { Player } from "@prisma/client";
import { useForm } from "react-hook-form";

import { useCreatePlayer, useUpdatePlayer } from "@/lib/hooks";
import { toastError } from "@/lib/utils";
import {
  CreatePlayerSchema,
  UpdatePlayerSchema,
  createPlayerSchema,
} from "@/lib/validation/player";
import { OverlayStateProps } from "@/types";

import { Button } from "@/components/ui/button";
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

interface AddUpdatePlayerDialogProps extends OverlayStateProps {
  playerToUpdate?: UpdatePlayerSchema;
  setPlayerData: React.Dispatch<React.SetStateAction<(Player | undefined)[]>>;
}

function AddUpdatePlayerDialog({
  open,
  setOpen,
  playerToUpdate,
  setPlayerData,
}: AddUpdatePlayerDialogProps) {
  const form = useForm<CreatePlayerSchema>({
    resolver: zodResolver(createPlayerSchema),
  });

  const {
    handleSubmit,
    control,
    reset,
    formState: { isDirty },
  } = form;

  const { mutate: createMutate } = useCreatePlayer();
  const { mutate: updateMutate } = useUpdatePlayer();

  // "Save & add another" keeps the dialog open for the next name.
  const keepOpen = useRef(false);

  async function onSubmit(data: CreatePlayerSchema | UpdatePlayerSchema) {
    if (!!playerToUpdate) {
      if (!isDirty) {
        setOpen(false);
        return;
      }
      setPlayerData(
        (prevData) =>
          prevData.map((player) =>
            player?.id === playerToUpdate.id
              ? { id: player.id, ...data }
              : player,
          ) as Player[],
      );
      setOpen(false);
      updateMutate(
        { id: playerToUpdate.id, ...data },
        {
          onSuccess: () => reset(),
          onError: (error) => {
            setPlayerData(
              (prevData) =>
                prevData.map((player) =>
                  player?.id === playerToUpdate.id
                    ? { ...playerToUpdate, id: player.id }
                    : player,
                ) as Player[],
            );
            toastError(error);
          },
        },
      );
      return;
    }

    const newId = "optimistic" + Math.random().toString(36);
    setPlayerData((prevData) => [
      ...prevData,
      { id: newId, ...data } as Player,
    ]);
    if (keepOpen.current) {
      reset({ name: "" });
      setTimeout(() => form.setFocus("name"), 0);
    } else setOpen(false);
    keepOpen.current = false;

    createMutate(data, {
      onError: (error) => {
        toastError(error);
        setPlayerData((prevData) =>
          prevData.filter((player) => player?.id !== newId),
        );
      },
    });
  }

  useEffect(() => {
    if (open && playerToUpdate) reset(playerToUpdate);
  }, [open, playerToUpdate, reset]);

  const editing = !!playerToUpdate;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o && !editing) reset({ name: "" });
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Rename player" : "Add player"}</DialogTitle>
          <DialogDescription>
            {editing ? "The new name shows everywhere, including past matches." : "Add someone who plays with you."}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. Rahul"
                      autoFocus
                      autoComplete="off"
                      autoCapitalize="words"
                      enterKeyHint="done"
                      {...field}
                      value={field.value ?? ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              {!editing && (
                <Button
                  type="submit"
                  variant="outline"
                  onClick={() => (keepOpen.current = true)}
                >
                  Save & add another
                </Button>
              )}
              <Button type="submit">
                {editing ? "Save" : "Add player"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export default AddUpdatePlayerDialog;
