import { useEffect } from "react";

import { useRouterState } from "@tanstack/react-router";

import { identifyUser, track, trackPageView } from "@/lib/analytics";
import { useAppSession } from "@/lib/auth/use-session";

// Outside React so strict mode's double effects don't count a page twice.
let lastPath: string | null = null;

/** Sends page views and ties them to the signed-in user. Renders nothing. */
function AnalyticsTracker() {
  const userId = useAppSession()?.user.id;
  const route = useRouterState({
    select: (s) => {
      const match = s.matches.at(-1);
      return !match || match.routeId === "__root__"
        ? "not_found"
        : match.fullPath;
    },
  });
  // From the same match as `route`, so the two always change together.
  const path = useRouterState({ select: (s) => s.matches.at(-1)?.pathname });

  // Before the page view, so the first one already belongs to the user.
  useEffect(() => {
    if (userId) identifyUser(userId);
  }, [userId]);

  useEffect(() => {
    if (!path || path === lastPath) return;
    lastPath = path;
    trackPageView(route);
  }, [path, route]);

  useEffect(() => {
    const onInstalled = () => track("pwa_installed");
    window.addEventListener("appinstalled", onInstalled);
    return () => window.removeEventListener("appinstalled", onInstalled);
  }, []);

  return null;
}

export default AnalyticsTracker;
