import type { ReactNode } from "react";

export interface Column<T> {
  key: string;
  /** Short header shown in the table. */
  label: string;
  /** What the short header stands for. */
  title?: string;
  value: (row: T) => ReactNode;
  /** What to sort by when the value isn't a plain number. Null (nothing to compare) goes last. */
  sort?: (row: T) => number | null;
  /** Fewer is better, so it sorts lowest first. */
  low?: boolean;
  /** Can't be sorted by, e.g. a link. */
  fixed?: boolean;
}

function sortValue<T>(column: Column<T>, row: T) {
  if (column.sort) return column.sort(row);
  const value = column.value(row);
  return typeof value === "number" ? value : null;
}

/** Best first by a column, or worst first when flipped. Equal rows keep their order; rows without a number stay last. */
export function sortRows<T>(rows: T[], column: Column<T>, flipped = false): T[] {
  const direction = !!column.low !== flipped ? 1 : -1;
  return rows
    .map((row) => ({ row, n: sortValue(column, row) }))
    .sort((a, b) => {
      if (a.n === null || b.n === null) return Number(a.n === null) - Number(b.n === null);
      return (a.n - b.n) * direction;
    })
    .map(({ row }) => row);
}
