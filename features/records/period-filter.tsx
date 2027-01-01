import { useState } from "react";

import { endOfMonth, endOfYear, format, startOfMonth, startOfYear, subDays, subMonths } from "date-fns";
import { SlidersHorizontal, X } from "lucide-react";
import { useQueryStates, parseAsString } from "nuqs";

import { useHistory } from "@/api-hooks/use-history";
import { track } from "@/lib/analytics";
import { capPeriodDate } from "@/lib/cap-period";
import { formatDateRange, parseDateRange } from "@/lib/date-range";
import type { HistoryFilter } from "@/lib/history";
import { cn } from "@/lib/utils";

import { Choice } from "@/components/choice";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/** Months and years run to their last day, so that on the 1st "This month" isn't the same dates as "Today". */
const PRESETS: { label: string; range: (today: Date) => [from: Date, to: Date] }[] = [
  { label: "Today", range: (d) => [d, d] },
  { label: "Last 7 days", range: (d) => [subDays(d, 6), d] },
  { label: "This month", range: (d) => [startOfMonth(d), endOfMonth(d)] },
  { label: "Last month", range: (d) => [startOfMonth(subMonths(d, 1)), endOfMonth(subMonths(d, 1))] },
  { label: "This year", range: (d) => [startOfYear(d), endOfYear(d)] },
];
const LATEST = ["5", "10", "20"];

const presetDate = (p: (typeof PRESETS)[number]) => formatDateRange(...p.range(new Date()));

/** `?date` when all time was asked for: without one, pages start on the period the owner chose. */
export const ALL_TIME = "all";

/** "3 Mar – 9 Mar 25", or one day. */
function rangeLabel(from: Date, to: Date) {
  if (format(from, "yyyy-MM-dd") === format(to, "yyyy-MM-dd")) return format(from, "d MMM yyyy");
  const sameYear = from.getFullYear() === to.getFullYear();
  return `${format(from, sameYear ? "d MMM" : "d MMM yy")} – ${format(to, "d MMM yy")}`;
}

/** What the filter covers, e.g. "This year, last 10 matches". Empty when it covers everything. */
export function filterLabel({ date, matches }: HistoryFilter) {
  const range = parseDateRange(date);
  return [
    range && (PRESETS.find((p) => presetDate(p) === date)?.label ?? rangeLabel(range.from, range.to)),
    parseInt(matches ?? "") > 0 && `last ${matches} matches`,
  ]
    .filter(Boolean)
    .join(", ");
}

/**
 * Which matches count, kept in the URL (`?date`, `?matches`) so a view can be shared.
 * Starts on the period the profile's owner chose. That's the normal view: it stays out of the URL,
 * and nothing is marked as filtered.
 */
export function usePeriodFilter() {
  const { data: history } = useHistory();
  const [state, setState] = useQueryStates({ date: parseAsString, matches: parseAsString });
  const start = capPeriodDate(history?.capPeriod ?? "ALL");
  const filter: HistoryFilter = {
    date: state.date === ALL_TIME ? null : (state.date ?? start),
    matches: state.matches,
  };
  const isStart = (f: HistoryFilter) => f.date === start && !(parseInt(f.matches ?? "") > 0);
  const clear = () => setState({ date: null, matches: null });
  function setFilter(next: Partial<HistoryFilter>) {
    const chosen = { ...filter, ...next };
    if (isStart(chosen)) clear();
    else setState({ ...chosen, date: chosen.date ?? ALL_TIME });
    for (const [key, value] of Object.entries(next))
      track("records_filtered", { filter: key as "date" | "matches", value: value ?? "all" });
  }
  return { filter, changed: !isStart(filter), setFilter, clear };
}

type PeriodFilterProps = ReturnType<typeof usePeriodFilter>;

/** Round button that opens the filter. Every choice applies at once. */
export function FilterButton({ filter, changed, setFilter, clear }: PeriodFilterProps) {
  const [open, setOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const { date } = filter;
  const range = parseDateRange(date);
  const preset = PRESETS.find((p) => presetDate(p) === date);
  const custom = choosing || (!!range && !preset);
  const label = filterLabel(filter);
  const latest = parseInt(filter.matches ?? "") > 0 ? filter.matches : null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setChoosing(false);
      }}
    >
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label={changed ? `Filter: ${label || "all time"}` : "Filter"}
            className={cn("shrink-0", changed && "border-primary text-primary")}
          />
        }
      >
        <SlidersHorizontal className="size-4" />
      </DialogTrigger>
      <DialogContent className="max-w-[380px]">
        <DialogHeader>
          <DialogTitle>Filter</DialogTitle>
          <DialogDescription>{label || "All matches count"}</DialogDescription>
        </DialogHeader>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold">When</h3>
          <div className="flex flex-wrap gap-2">
            <Choice
              on={!range && !custom}
              onClick={() => {
                setChoosing(false);
                setFilter({ date: null });
              }}
            >
              All time
            </Choice>
            {PRESETS.map((p) => (
              <Choice
                key={p.label}
                on={!custom && p === preset}
                onClick={() => {
                  setChoosing(false);
                  setFilter({ date: presetDate(p) });
                }}
              >
                {p.label}
              </Choice>
            ))}
            <Choice on={custom} onClick={() => setChoosing(true)}>
              Choose dates
            </Choice>
          </div>
          {custom && (
            <Calendar
              mode="range"
              className="mx-auto p-0 pt-2"
              selected={range ?? undefined}
              onSelect={(r) => setFilter({ date: r?.from ? formatDateRange(r.from, r.to) : null })}
              defaultMonth={range && range.to < new Date() ? range.to : new Date()}
              endMonth={new Date()}
              disabled={{ after: new Date() }}
            />
          )}
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold">How many matches</h3>
          <div className="flex flex-wrap gap-2">
            <Choice on={!latest} onClick={() => setFilter({ matches: null })}>
              All
            </Choice>
            {LATEST.map((n) => (
              <Choice key={n} on={latest === n} onClick={() => setFilter({ matches: n })}>
                Last {n}
              </Choice>
            ))}
          </div>
        </section>

        <DialogFooter className="flex-row gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">
          <Button
            variant="outline"
            disabled={!changed}
            onClick={() => {
              setChoosing(false);
              clear();
            }}
          >
            Clear filter
          </Button>
          <Button onClick={() => setOpen(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Says a filter is on, and clears it with a tap. */
export function FilterChip({ filter, changed, clear }: PeriodFilterProps) {
  if (!changed) return null;
  const label = filterLabel(filter) || "All time";
  return (
    <button
      type="button"
      onClick={clear}
      aria-label={`Clear filter: ${label}`}
      className="mb-3 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-primary/10 px-4 text-sm font-semibold text-primary first-letter:uppercase hover:bg-primary/15"
    >
      {label}
      <X className="size-4" />
    </button>
  );
}
