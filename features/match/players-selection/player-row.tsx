import type { ReactNode } from "react";

import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import CapBadge from "@/components/cap-badge";

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

/** `good` / `bad` from the picking side's point of view. */
export interface RowInsight {
  text: string;
  tone: "good" | "bad";
}

interface PlayerRowProps {
  /** For the orange / purple cap marks. */
  playerId?: string;
  name: string;
  /** Muted second line, e.g. current figures. */
  detail?: string;
  /** Coloured third line, e.g. a notable head-to-head. */
  insight?: RowInsight;
  /** Pill on the right, e.g. "Striker" or "Out". */
  tag?: ReactNode;
  tagTone?: "default" | "selected" | "warn";
  selected?: boolean;
  /** Shown in the avatar when selected (e.g. pick order); a tick otherwise. */
  badge?: ReactNode;
  disabled?: boolean;
  onClick?: () => void;
}

/** One tappable player in a picker list. */
function PlayerRow({ playerId, name, detail, insight, tag, tagTone = "default", selected, badge, disabled, onClick }: PlayerRowProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 min-h-14 rounded-2xl border border-transparent bg-muted/60 px-3 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected && "border-emerald-500 bg-emerald-500/10 hover:bg-emerald-500/15",
        disabled && "cursor-not-allowed opacity-45 hover:bg-muted/60",
      )}
    >
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full bg-background text-xs font-semibold text-muted-foreground",
          selected && "bg-emerald-500 text-white",
        )}
      >
        {selected ? (badge ?? <Check className="size-4" />) : initials(name)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1">
          <span className={cn("truncate text-sm", selected ? "font-semibold" : "font-medium")}>{name}</span>
          <CapBadge playerId={playerId} />
        </span>
        {detail && <span className="block truncate text-xs tabular-nums text-muted-foreground">{detail}</span>}
        {insight && (
          <span
            className={cn(
              "mt-0.5 block truncate text-xs font-medium",
              insight.tone === "good" ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400",
            )}
          >
            {insight.text}
          </span>
        )}
      </span>
      {tag && (
        <span
          className={cn(
            "shrink-0 rounded-full bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground",
            tagTone === "selected" && "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
            tagTone === "warn" && "bg-amber-500/15 text-amber-700 dark:text-amber-400",
          )}
        >
          {tag}
        </span>
      )}
    </button>
  );
}

export default PlayerRow;
