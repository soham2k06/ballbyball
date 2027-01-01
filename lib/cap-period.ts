import { endOfMonth, endOfYear, startOfMonth, startOfYear } from "date-fns";

import { formatDateRange } from "@/lib/date-range";

/** Which matches count everywhere but on player profiles. Set by the profile's owner. */
export const CAP_PERIODS = ["ALL", "YEAR", "MONTH"] as const;
export type CapPeriod = (typeof CAP_PERIODS)[number];

/** `best` ends "Most runs ..." while the period is on, `then` once a match may be from an earlier one. */
export const CAP_PERIOD_TEXT: Record<CapPeriod, { label: string; best: string; then: string }> = {
  ALL: { label: "Overall", best: "ever", then: "ever" },
  YEAR: { label: "This year", best: "this year", then: "of the year" },
  MONTH: { label: "This month", best: "this month", then: "of the month" },
};

/** What's stored, or overall for anyone who never chose. */
export const toCapPeriod = (stored: unknown): CapPeriod =>
  CAP_PERIODS.find((p) => p === stored) ?? "ALL";

/** Its days on this device's calendar as a `date` filter, or null for every match. */
export function capPeriodDate(period: CapPeriod, today = new Date()) {
  if (period === "ALL") return null;
  return period === "YEAR"
    ? formatDateRange(startOfYear(today), endOfYear(today))
    : formatDateRange(startOfMonth(today), endOfMonth(today));
}
