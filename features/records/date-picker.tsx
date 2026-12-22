import * as React from "react";

import { format, startOfMonth, startOfYear, subDays } from "date-fns";
import { Calendar as CalendarIcon, X } from "lucide-react";
import type { DateRange } from "react-day-picker";
import { toast } from "sonner";

import { formatDateRange, parseDateRange } from "@/lib/date-range";
import { cn } from "@/lib/utils";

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

interface DatePickerProps {
  /** "yyyy-MM-dd" or "yyyy-MM-dd..yyyy-MM-dd". */
  date?: string | null;
  // eslint-disable-next-line no-unused-vars
  setDate: (date: string | null) => void;
}

const PRESETS: { label: string; range: () => DateRange }[] = [
  { label: "Today", range: () => ({ from: new Date(), to: new Date() }) },
  { label: "Last 7 days", range: () => ({ from: subDays(new Date(), 6), to: new Date() }) },
  // { label: "Last 30 days", range: () => ({ from: subDays(new Date(), 29), to: new Date() }) },
  { label: "This month", range: () => ({ from: startOfMonth(new Date()), to: new Date() }) },
  { label: "This year", range: () => ({ from: startOfYear(new Date()), to: new Date() }) },
];

/** "3 Mar – 9 Mar 25", or one day. */
export function rangeLabel(from: Date, to: Date) {
  if (format(from, "yyyy-MM-dd") === format(to, "yyyy-MM-dd")) return format(from, "d MMM yyyy");
  const sameYear = from.getFullYear() === to.getFullYear();
  return `${format(from, sameYear ? "d MMM" : "d MMM yy")} – ${format(to, "d MMM yy")}`;
}

/** Date range filter: tap a start and an end day, or use a preset. */
export default function DatePicker({ date, setDate }: DatePickerProps) {
  const current = parseDateRange(date);
  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<DateRange | undefined>();
  const [month, setMonth] = React.useState<Date>(new Date());

  function onOpenChange(o: boolean) {
    if (o) {
      setDraft(current ? { from: current.from, to: current.to } : undefined);
      setMonth(current?.to ?? new Date());
    }
    setOpen(o);
  }

  function apply(range: DateRange | undefined) {
    setDate(range?.from ? formatDateRange(range.from, range.to) : null);
    setOpen(false);
  }

  const text = current ? rangeLabel(current.from, current.to) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <div className="relative w-full min-w-0 sm:w-auto">
        <DialogTrigger
          render={
            <Button
              variant="outline"
              className={cn(
              "h-9 w-full justify-start px-3 text-left font-normal sm:w-[210px]",
              text ? "pr-8" : "text-muted-foreground",
              )}
            />
          }
        >
          <CalendarIcon className="mr-2 size-4 shrink-0" />
          <span className="truncate">{text ?? "Any date"}</span>
        </DialogTrigger>
        {text && (
          <button
            type="button"
            onClick={() => setDate(null)}
            aria-label="Clear dates"
            className="absolute right-1.5 top-1/2 z-10 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      <DialogContent className="max-w-[360px]">
        <DialogHeader>
          <DialogTitle>Choose dates</DialogTitle>
          <DialogDescription>
            {draft?.from
              ? draft.to
                ? rangeLabel(draft.from, draft.to)
                : `${format(draft.from, "d MMM yyyy")} – tap an end date`
              : "Tap a start date, then an end date."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => apply(p.range())}
              className="rounded-full border px-3 py-1 text-xs font-medium hover:bg-muted"
            >
              {p.label}
            </button>
          ))}
        </div>

        <Calendar
          mode="range"
          className="mx-auto p-0"
          selected={draft}
          onSelect={setDraft}
          month={month}
          onMonthChange={setMonth}
          endMonth={new Date()}
          disabled={{ after: new Date() }}
        />

        <DialogFooter className="flex-row gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">
          <Button variant="outline" onClick={() => apply(undefined)}>
            Clear
          </Button>
          <Button onClick={() => (draft?.from ? apply(draft) : toast.error("Pick a start date first"))}>
            Apply
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
