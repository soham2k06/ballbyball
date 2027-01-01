import { useState } from "react";

import { Check, ChevronDown, UserRoundPlus } from "lucide-react";

import { cn } from "@/lib/utils";

import { SearchInput } from "@/components/list-page";
import PlayerAvatar from "@/components/player-avatar";

import { RecordSheet } from "@/features/records/record-sheet";

type Person = { id: string; name: string };

const BORDERS = {
  blue: "border-blue-500/60",
  amber: "border-amber-500/70",
  plain: "border-border",
};

/** A slot for one player, chosen from a searchable list. */
function PlayerPicker({
  players,
  picked,
  onPick,
  label,
  color = "plain",
  className,
}: {
  players: Person[];
  picked: string | null;
  onPick: (id: string) => void;
  /** What the slot is for, e.g. "Batter". */
  label: string;
  color?: keyof typeof BORDERS;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const name = players.find((p) => p.id === picked)?.name;
  const q = search.trim().toLowerCase();
  const found = q ? players.filter((p) => p.name.toLowerCase().includes(q)) : players;

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setSearch("");
          setOpen(true);
        }}
        className={cn(
          "flex h-12 w-full min-w-0 items-center gap-2 rounded-full border-[1.5px] bg-card pl-2 pr-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          BORDERS[color],
          className,
        )}
      >
        {name ? (
          <PlayerAvatar name={name} className="size-8" />
        ) : (
          <UserRoundPlus className="size-6 shrink-0 text-muted-foreground" />
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11px] leading-tight text-muted-foreground">{label}</span>
          <span className="block truncate text-sm font-semibold leading-tight">{name ?? "Choose"}</span>
        </span>
        {/* Two pickers share a phone's width, and the name needs the room more. */}
        <ChevronDown
          className={cn("size-3.5 shrink-0 text-muted-foreground", color !== "plain" && "max-sm:hidden")}
        />
      </button>

      <RecordSheet open={open} onOpenChange={setOpen} title={label} description={`${players.length} players`}>
        {/* Stays put while the names scroll under it. */}
        <div className="sticky top-0 z-[1] bg-background p-3">
          <SearchInput value={search} onChange={setSearch} placeholder="Search players" className="sm:max-w-none" />
        </div>
        <ul>
          {found.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={p.id === picked}
                onClick={() => {
                  onPick(p.id);
                  setOpen(false);
                }}
                className="flex h-12 w-full items-center gap-3 px-4 text-left font-medium hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none"
              >
                <PlayerAvatar name={p.name} />
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                {p.id === picked && <Check className="size-5 shrink-0 text-primary" />}
              </button>
            </li>
          ))}
          {!found.length && (
            <li className="px-4 py-10 text-center text-sm text-muted-foreground">No one matches &ldquo;{search}&rdquo;</li>
          )}
        </ul>
      </RecordSheet>
    </>
  );
}

export default PlayerPicker;
