import React, { useState } from "react";

import { ArrowUpDown } from "lucide-react";

import { cn } from "@/lib/utils";
import { PlayerSimplified } from "@/types";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

type QueryType = string | null;
// eslint-disable-next-line no-unused-vars
type SetQueryType = (value: string | null) => void;
type Mode = "player" | "h2h" | "all";

interface PlayerSelectionProps {
  players: PlayerSimplified[];
  batsman: QueryType;
  setBatsman: SetQueryType;
  bowler: QueryType;
  setBowler: SetQueryType;
  player: QueryType;
  setPlayer: SetQueryType;
  allState: QueryType;
  setAllState: SetQueryType;
  /** Rendered under the inputs (e.g. the date filter). */
  children?: React.ReactNode;
}

const MODES: { value: Mode; label: string }[] = [
  { value: "player", label: "One player" },
  { value: "h2h", label: "Head to head" },
  { value: "all", label: "All" },
];

function PlayerSelect({
  id,
  label,
  value,
  options,
  placeholder,
  onChange,
  className,
}: {
  id: string;
  className?: string;
  label: string;
  value: QueryType;
  options: PlayerSimplified[];
  placeholder: string;
  // eslint-disable-next-line no-unused-vars
  onChange: (value: string | null) => void;
}) {
  return (
    <div className={cn("min-w-0 flex-1 space-y-1.5", className)}>
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Select
        id={id}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        className={cn("h-10 px-2", !value && "text-muted-foreground")}
      >
        <option value="">{placeholder}</option>
        {options.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </Select>
    </div>
  );
}

function PlayerSelection({
  players,
  batsman,
  setBatsman,
  bowler,
  setBowler,
  player,
  setPlayer,
  allState,
  setAllState,
  children,
}: PlayerSelectionProps) {
  const [mode, setMode] = useState<Mode>(
    allState ? "all" : batsman || bowler ? "h2h" : "player",
  );

  function switchMode(next: Mode) {
    setMode(next);
    setPlayer(null);
    setBatsman(null);
    setBowler(null);
    setAllState(next === "all" ? "true" : null);
  }

  return (
    <div className="mb-5 space-y-3 rounded-xl border bg-card p-3 sm:p-4">
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1" role="tablist">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            role="tab"
            aria-selected={mode === m.value}
            onClick={() => switchMode(m.value)}
            className={cn(
              "rounded-md px-2 py-1.5 text-sm font-medium transition-colors",
              mode === m.value
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      {mode === "player" && (
        <PlayerSelect
          id="rivalries-player"
          label="Player"
          value={player}
          options={players}
          placeholder="Choose a player"
          onChange={setPlayer}
        />
      )}

      {mode === "h2h" && (
        // Mobile: selects stacked, swap button in a narrow column beside them.
        // Desktop: one row, swap button lined up with the selects (not labels).
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-x-3">
          <PlayerSelect
            className="col-start-1 row-start-1"
            id="rivalries-batsman"
            label="Batter"
            value={batsman}
            options={players.filter((p) => p.id !== bowler)}
            placeholder="Any batter"
            onChange={setBatsman}
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="col-start-2 row-span-2 row-start-1 size-10 self-center rounded-full sm:row-span-1 sm:self-end"
            disabled={!batsman && !bowler}
            onClick={() => {
              setBatsman(bowler);
              setBowler(batsman);
            }}
            aria-label="Swap batter and bowler"
          >
            <ArrowUpDown className="size-4 sm:rotate-90" />
          </Button>
          <PlayerSelect
            className="col-start-1 row-start-2 sm:col-start-3 sm:row-start-1"
            id="rivalries-bowler"
            label="Bowler"
            value={bowler}
            options={players.filter((p) => p.id !== batsman)}
            placeholder="Any bowler"
            onChange={setBowler}
          />
        </div>
      )}

      {mode === "all" && (
        <p className="text-sm text-muted-foreground">
          Every batter vs bowler match-up, biggest first.
        </p>
      )}

      {children}
    </div>
  );
}

export default PlayerSelection;
