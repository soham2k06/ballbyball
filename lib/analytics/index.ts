import type { PostHog } from "posthog-js";

import type { EventArgs, EventName } from "./events";
import { sanitize } from "./sanitize";

const KEY = import.meta.env.VITE_PUBLIC_POSTHOG_KEY;
const HOST =
  import.meta.env.VITE_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";

/** Survives the trip to Google and back, so `signed_in` is only sent for real sign-ins. */
const SIGN_IN_FLAG = "bbb:signing-in";

let client: PostHog | null = null;
let loading = false;
let enabled = !!KEY && typeof window !== "undefined";
let waiting: ((posthog: PostHog) => void)[] = [];

const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches;

/**
 * Runs `fn` with PostHog, loading it first if needed. It's a separate chunk so
 * it never holds up the scorer on a slow connection. Without a key, does nothing.
 */
function withPostHog(fn: (posthog: PostHog) => void) {
  if (!enabled) return;
  if (client) return fn(client);
  waiting.push(fn);
  if (loading) return;
  loading = true;
  import("posthog-js")
    .then(({ default: posthog }) => {
      posthog.init(KEY!, {
        api_host: HOST,
        person_profiles: "identified_only",
        // Page views are sent by AnalyticsTracker, which knows the route pattern.
        capture_pageview: false,
        capture_pageleave: true,
        // Clicks and recordings would send player names, and scoring is hundreds of taps.
        autocapture: false,
        rageclick: false,
        capture_dead_clicks: false,
        capture_heatmaps: false,
        disable_session_recording: true,
        disable_surveys: true,
        // Flags aren't used, and that request skips before_send, so it could carry an invite token.
        advanced_disable_flags: true,
        before_send: (event) => {
          if (window.location.pathname.startsWith("/super-admin")) return null;
          return {
            ...event,
            properties: {
              ...sanitize(event.properties),
              environment: import.meta.env.MODE,
              installed: isInstalled(),
            },
            ...(event.$set && { $set: sanitize(event.$set) }),
            ...(event.$set_once && { $set_once: sanitize(event.$set_once) }),
          };
        },
      });
      client = posthog;
      waiting.forEach((run) => run(posthog));
    })
    .catch(() => {
      // Blocked or offline: the app carries on without analytics.
      enabled = false;
    })
    .finally(() => {
      waiting = [];
    });
}

/** Sends a product event. See `events.ts` for the full list. */
export function track<E extends EventName>(event: E, ...args: EventArgs<E>) {
  const timestamp = new Date();
  withPostHog((posthog) => posthog.capture(event, args[0], { timestamp }));
}

/** `route` is the pattern (`/match/$matchId`), so all matches count as one page. */
export function trackPageView(route: string) {
  const timestamp = new Date();
  // Read now: the page may have changed again by the time PostHog has loaded.
  const { href, pathname, search } = window.location;
  const params = new URLSearchParams(search);
  withPostHog((posthog) =>
    posthog.capture(
      "$pageview",
      {
        $current_url: href,
        $pathname: pathname,
        route,
        shared_view: params.has("u") || params.has("user"),
      },
      { timestamp },
    ),
  );
}

export function trackError(error: unknown) {
  withPostHog((posthog) => posthog.captureException(error));
}

export function trackSignInStarted() {
  track("sign_in_started");
  try {
    sessionStorage.setItem(SIGN_IN_FLAG, "1");
  } catch {
    // Storage unavailable: only `signed_in` is lost.
  }
}

/** Ties events to the account by id only; names and emails stay in our database. */
export function identifyUser(id: string) {
  withPostHog((posthog) => posthog.identify(id));
  try {
    if (!sessionStorage.getItem(SIGN_IN_FLAG)) return;
    sessionStorage.removeItem(SIGN_IN_FLAG);
    track("signed_in");
  } catch {
    // Storage unavailable.
  }
}

/** Call after signing out, so the next person on this device starts fresh. */
export function trackSignedOut() {
  track("signed_out");
  withPostHog((posthog) => posthog.reset());
}
