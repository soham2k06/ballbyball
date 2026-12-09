import { useRouteContext } from "@tanstack/react-router";

/** Session resolved by the root route (SSR-safe, no loading state). */
export function useAppSession() {
  return useRouteContext({ from: "__root__", select: (ctx) => ctx.session });
}
