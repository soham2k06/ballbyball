// Shared by the match page and its skeleton, so nothing jumps when the match arrives.
/** Under the header, as wide as it. */
export const MATCH_PAGE = "mx-auto w-full max-w-6xl flex-1 px-4 pb-8 pt-3 sm:pt-4";
/** Everything of a live match is read in one column. */
export const LIVE_COLUMN = "mx-auto w-full max-w-2xl space-y-3";
/** Two equal cards next to each other from tablets up. */
export const PAIR = "grid gap-3 md:grid-cols-2 md:items-start";
/** Main column with a narrower one beside it on desktop. */
export const MAIN_SIDE =
  "grid gap-3 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start";

// Every table and list on the match page is built from these heights, with 1rem at the sides.
/** Column names. */
export const HEAD_ROW = "h-8 text-xs text-muted-foreground";
/** One line of text. */
export const ROW_1 = "h-11";
/** Two lines of text. */
export const ROW_2 = "h-14";
/** Number columns, the same in every table so they line up from card to card. */
export const NUM = "w-9 px-1 max-[359px]:w-7 max-[359px]:px-0.5 text-right font-normal tabular-nums";
/** The last column: room for "128.6" and the card's side padding. */
export const NUM_LAST = "w-[60px] max-[359px]:w-[54px] pr-4 text-right font-normal tabular-nums";
