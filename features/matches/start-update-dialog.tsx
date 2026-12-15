import { useEffect, useState } from "react";

import { useNavigate } from "@tanstack/react-router";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, ChevronLeft, Loader2, Minus, Plus, Search } from "lucide-react";
import { useForm } from "react-hook-form";

import { useUserRef } from "@/lib/hooks/use-user-ref";
import { useCreateMatch, useUpdateMatch, useValidateMatchData } from "@/lib/hooks";
import { cn, abbreviateEntity } from "@/lib/utils";
import {
  CreateMatchSchema,
  UpdateMatchSchema,
  createMatchSchema,
} from "@/lib/validation/match";
import { OverlayStateProps, TeamWithPlayers } from "@/types";

import { Button } from "@/components/ui/button";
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import LoadingButton from "@/components/ui/loading-button";

import OverPresets from "./over-presets";

const STEPS = [
  { title: "Teams", description: "Pick two teams and set up the match." },
  { title: "Batting first", description: "Choose which team bats first." },
  { title: "Overs", description: "How many overs does each side get?" },
] as const;
const LAST_STEP = STEPS.length - 1;

/** "A", "A and B", "A, B and C". */
const listNames = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

interface StartUpdateMatchDialogProps extends OverlayStateProps {
  matchToUpdate?: UpdateMatchSchema & {
    teams: { id: string; batFirst?: boolean }[];
  };
  teams: TeamWithPlayers[];
  isTeamsFetching: boolean;
}

function StartUpdateMatchDialog({
  open,
  setOpen,
  matchToUpdate,
  teams,
  isTeamsFetching,
}: StartUpdateMatchDialogProps) {
  const navigate = useNavigate();
  const userRef = useUserRef();
  const [isMatchNameModified, setIsMatchNameModified] = useState(false);

  const form = useForm<CreateMatchSchema>({
    resolver: zodResolver(createMatchSchema),
    defaultValues: {
      name: "",
      teamIds: [],
      overs: 0,
      allowSinglePlayer: true,
      allowSharedPlayers: false,
    },
  });

  const {
    handleSubmit,
    control,
    reset,
    formState: { isDirty },
  } = form;

  const { mutate: createMutate, isPending: isCreating } = useCreateMatch();
  const { mutate: updateMutate, isPending: isUpdating } = useUpdateMatch();

  const watchedTeamIds = form.watch("teamIds") || [];
  const selectedTeams = watchedTeamIds
    .map((id) => teams.find((team) => team.id === id))
    .filter((t) => t !== undefined);
  const defBatFirstTeam = matchToUpdate
    ? teams.find((team) =>
        matchToUpdate?.teams.some((t) => t.batFirst && t.id === team.id),
      )
    : null;

  const { sharedPlayers, containsSamePlayer, isDifferentPlayerLengthTeams } =
    useValidateMatchData(selectedTeams ?? []);

  const isPending = isCreating || isUpdating;

  async function onSubmit(formData: CreateMatchSchema) {
    // The setting only means something while the teams actually share someone.
    const data = { ...formData, allowSharedPlayers: containsSamePlayer && !!formData.allowSharedPlayers };
    if (matchToUpdate) {
      if (!isDirty) {
        setOpen(false);
        return;
      }
      updateMutate(
        { ...data, id: matchToUpdate.id },
        {
          onSuccess: () => {
            reset();
            setOpen(false);
          },
        },
      );

      return;
    } else {
      createMutate(data, {
        onSuccess: (result) => {
          reset();
          setOpen(false);
          navigate({ to: "/match/$matchId", params: { matchId: result.id }, search: { user: userRef ?? undefined } });
        },
      });
    }
  }

  useEffect(() => {
    if (open && matchToUpdate) {
      matchToUpdate.batFirst = defBatFirstTeam?.id;
      reset({ ...matchToUpdate, allowSharedPlayers: !!matchToUpdate.allowSharedPlayers });
    }
  }, [open, matchToUpdate, defBatFirstTeam?.id, reset]);

  useEffect(() => {
    const numTeams = (form.watch("teamIds") || []).length;
    if (!isMatchNameModified && !form.watch("name") && numTeams === 2) {
      const formattedTime = Intl.DateTimeFormat("en-US", {
        hour: "2-digit",
        minute: "numeric",
        hour12: true,
      })
        .format(new Date())
        .replace(/\s[AP]M/, "");

      const matchName = `${selectedTeams
        .map((team) => (team.name ? abbreviateEntity(team.name) : ""))
        .join(" vs ")} (${formattedTime})`;

      form.resetField("name", { defaultValue: matchName });
    }
  }, [form, selectedTeams, isMatchNameModified]);

  const [teamSearch, setTeamSearch] = useState("");
  const visibleTeams = teamSearch
    ? teams.filter((t) => t.name.toLowerCase().includes(teamSearch.toLowerCase()))
    : teams;
  const batFirst = form.watch("batFirst");

  // Default the batting side to the first picked team; drop it if that team is removed.
  useEffect(() => {
    if (watchedTeamIds.length && !watchedTeamIds.includes(batFirst ?? ""))
      form.setValue("batFirst", watchedTeamIds[0], { shouldDirty: true });
    if (!watchedTeamIds.length && batFirst) form.setValue("batFirst", "");
  }, [watchedTeamIds.join(","), batFirst]); // eslint-disable-line react-hooks/exhaustive-deps

  const overs = form.watch("overs") || 0;

  // Wizard: 0 = teams & settings, 1 = batting first, 2 = overs.
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  async function goNext() {
    const fields = step === 0 ? (["teamIds", "name"] as const) : (["batFirst"] as const);
    if (!(await form.trigger(fields))) return;
    if (step === 0 && containsSamePlayer && !form.getValues("allowSharedPlayers")) {
      form.setError("allowSharedPlayers", {
        message: "Turn this on, or pick teams that don't share players.",
      });
      return;
    }
    setStep((s) => Math.min(LAST_STEP, s + 1));
  }

  const stepMeta = STEPS[step];

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setTeamSearch("");
      }}
    >
      <DialogContent className="gap-0 p-0 sm:p-0">
        <DialogHeader className="border-b p-4">
          <DialogTitle>{matchToUpdate ? "Edit match" : "Start a match"}</DialogTitle>
          <DialogDescription>{stepMeta.description}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={(e) => {
              if (step < LAST_STEP) {
                e.preventDefault();
                void goNext();
                return;
              }
              void handleSubmit(onSubmit)(e);
            }}
            className="flex flex-col"
          >
            <div className="space-y-5 p-4">
              {step === 0 && (
                <>
                  <FormField
                    control={form.control}
                    name="teamIds"
                    render={({ field }) => {
                      const selected = field.value ?? [];
                      const toggle = (id: string) =>
                        field.onChange(
                          selected.includes(id)
                            ? selected.filter((v) => v !== id)
                            : selected.length >= 2
                              ? [selected[1], id]
                              : [...selected, id],
                        );
                      return (
                        <FormItem>
                          <div className="flex items-center justify-between">
                            <FormLabel>Teams</FormLabel>
                            <span className="text-xs tabular-nums text-muted-foreground">
                              {selected.length}/2 selected
                            </span>
                          </div>
                          {isTeamsFetching && !teams.length ? (
                            <div className="flex items-center gap-2 rounded-lg bg-muted p-4 text-xs">
                              <Loader2 className="size-3 animate-spin" /> Loading teams
                            </div>
                          ) : (
                            <>
                              {teams.length > 6 && (
                                <div className="relative">
                                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                                  <Input
                                    value={teamSearch}
                                    onChange={(e) => setTeamSearch(e.target.value)}
                                    placeholder="Search teams"
                                    className="pl-9"
                                  />
                                </div>
                              )}
                              <ul className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto p-0.5">
                                {visibleTeams.map((team) => {
                                  const index = selected.indexOf(team.id);
                                  const isSelected = index !== -1;
                                  return (
                                    <li key={team.id}>
                                      <button
                                        type="button"
                                        aria-pressed={isSelected}
                                        onClick={() => toggle(team.id)}
                                        className={cn(
                                          "flex w-full items-center gap-2 rounded-lg border p-2.5 text-left transition-colors",
                                          isSelected
                                            ? "border-primary bg-primary/10 ring-1 ring-primary"
                                            : "hover:bg-muted",
                                        )}
                                      >
                                        <span
                                          className={cn(
                                            "flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold",
                                            isSelected
                                              ? "border-primary bg-primary text-primary-foreground"
                                              : "text-transparent",
                                          )}
                                        >
                                          {isSelected ? index + 1 : ""}
                                        </span>
                                        <span className="min-w-0">
                                          <span className="block truncate text-sm font-medium">{team.name}</span>
                                          <span className="block text-xs text-muted-foreground">
                                            {team.players?.length ?? 0} players
                                          </span>
                                        </span>
                                      </button>
                                    </li>
                                  );
                                })}
                                {!visibleTeams.length && (
                                  <li className="col-span-2 py-4 text-center text-sm text-muted-foreground">
                                    No teams match &ldquo;{teamSearch}&rdquo;
                                  </li>
                                )}
                              </ul>
                            </>
                          )}
                          <FormMessage />
                        </FormItem>
                      );
                    }}
                  />

                  <FormField
                    control={control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Match name</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Filled in when you pick teams"
                            {...field}
                            onChange={(e) => {
                              setIsMatchNameModified(true);
                              field.onChange(e);
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="allowSinglePlayer"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex cursor-pointer flex-row items-start gap-3 space-y-0 rounded-lg border p-3 font-normal">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                              className="mt-0.5"
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <p className="font-medium">Last player can bat alone</p>
                            <FormDescription>
                              The innings doesn&apos;t end when only one batter is left.
                            </FormDescription>
                          </div>
                        </FormLabel>
                      </FormItem>
                    )}
                  />

                  {watchedTeamIds.length >= 2 && containsSamePlayer && (
                    <FormField
                      control={form.control}
                      name="allowSharedPlayers"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex cursor-pointer flex-row items-start gap-3 space-y-0 rounded-lg border p-3 font-normal">
                            <FormControl>
                              <Checkbox
                                checked={!!field.value}
                                onCheckedChange={(checked) => {
                                  field.onChange(checked);
                                  form.clearErrors("allowSharedPlayers");
                                }}
                                className="mt-0.5"
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <p className="font-medium">Shared players</p>
                              <FormDescription>
                                {listNames(sharedPlayers.map((p) => p.name))}{" "}
                                {sharedPlayers.length === 1 ? "plays" : "play"} for both teams. They
                                can bat for one side and bowl for the other, never both at once.
                              </FormDescription>
                            </div>
                          </FormLabel>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  {watchedTeamIds.length >= 2 && isDifferentPlayerLengthTeams && (
                    <div className="flex gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                      <p>The teams have a different number of players.</p>
                    </div>
                  )}
                </>
              )}

              {step === 1 && (
                <FormField
                  control={control}
                  name="batFirst"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Batting first</FormLabel>
                      <div className="grid grid-cols-2 gap-2">
                        {selectedTeams.map((team) => {
                          const isSelected = field.value === team.id;
                          return (
                            <button
                              key={team.id}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => {
                                field.onChange(team.id);
                                setStep(2);
                              }}
                              className={cn(
                                "flex min-w-0 flex-col items-center gap-1 rounded-lg border p-4 text-center transition-colors",
                                isSelected
                                  ? "border-primary bg-primary/10 ring-1 ring-primary"
                                  : "hover:bg-muted",
                              )}
                            >
                              <span className="w-full truncate font-semibold">{team.name}</span>
                              <span className="text-xs text-muted-foreground">
                                {isSelected ? "Bats first" : "Bowls first"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {step === 2 && (
                <FormField
                  control={form.control}
                  name="overs"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Overs per side</FormLabel>
                      <OverPresets
                        value={overs}
                        disabled={isPending}
                        onPick={(n) => {
                          field.onChange(n);
                          void handleSubmit(onSubmit)();
                        }}
                      />
                      <p className="pt-2 text-xs text-muted-foreground">Or set your own</p>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="shrink-0"
                          aria-label="Fewer overs"
                          disabled={overs <= 1}
                          onClick={() => field.onChange(Math.max(1, overs - 1))}
                        >
                          <Minus className="size-4" />
                        </Button>
                        <FormControl>
                          <Input
                            type="number"
                            inputMode="numeric"
                            placeholder="Overs"
                            className="text-center text-base font-semibold tabular-nums"
                            {...field}
                            value={field.value || ""}
                            onChange={(e) => {
                              const value = e.target.value;
                              field.onChange(parseInt(value.replace(/^0+/, "")));
                            }}
                          />
                        </FormControl>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="shrink-0"
                          aria-label="More overs"
                          disabled={overs >= 50}
                          onClick={() => field.onChange(Math.min(50, overs + 1))}
                        >
                          <Plus className="size-4" />
                        </Button>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>

            <DialogFooter className="sticky bottom-0 flex-row items-center justify-between gap-2 border-t bg-background p-4 sm:justify-between">
              {step > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="-ml-2 text-muted-foreground"
                  disabled={isPending}
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                >
                  <ChevronLeft className="size-4" />
                  Back
                </Button>
              ) : (
                <span />
              )}
              {step === 0 && (
                <Button type="submit" className="max-sm:flex-1">
                  Continue
                </Button>
              )}
              {step === LAST_STEP && (
                <LoadingButton
                  type="submit"
                  className="max-sm:flex-1"
                  disabled={isPending}
                  loading={isPending}
                >
                  {matchToUpdate
                    ? isPending
                      ? "Saving..."
                      : "Save changes"
                    : isPending
                      ? "Starting..."
                      : "Start match"}
                </LoadingButton>
              )}
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export default StartUpdateMatchDialog;
