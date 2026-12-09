import { endOfDay, format, isValid, parseISO, startOfDay } from "date-fns";

/** `date` URL param: "yyyy-MM-dd" (one day) or "yyyy-MM-dd..yyyy-MM-dd" (inclusive range). */
export function parseDateRange(
  param: string | null | undefined,
): { from: Date; to: Date } | null {
  if (!param) return null;
  const [a, b = a] = param.split("..");
  const from = parseISO(a);
  const to = parseISO(b);
  if (!isValid(from) || !isValid(to)) return null;
  return from <= to
    ? { from: startOfDay(from), to: endOfDay(to) }
    : { from: startOfDay(to), to: endOfDay(from) };
}

export function formatDateRange(from: Date, to?: Date | null) {
  const f = format(from, "yyyy-MM-dd");
  const t = to ? format(to, "yyyy-MM-dd") : f;
  return f === t ? f : `${f}..${t}`;
}
