/**
 * Headers for an answer Vercel's cache may give to everyone asking for the same
 * URL, for `seconds`, plus `stale` more while it fetches a new one. Browsers still
 * ask every time. Only for answers that don't depend on who's signed in.
 */
export const sharedCache = (seconds: number, stale = seconds) => ({
  "Cache-Control": "public, max-age=0, must-revalidate",
  "Vercel-CDN-Cache-Control": `public, max-age=${seconds}, stale-while-revalidate=${stale}`,
});

export const NO_STORE = { "Cache-Control": "no-store" };
