import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";

import ErrorPage from "@/components/error-page";
import FullPageLoader from "@/components/full-page-loader";
import NotFoundPage from "@/components/not-found-page";

import { routeTree } from "./routeTree.gen";

// The share-link owner is `?u=` in the address bar but `search.user` in code.
// Links from before the rename still say `?user=`, which parses the same.
const USER_PARAM = "u";

// Plain URLSearchParams semantics (every value is a string), same as Next.js.
// The default JSON-ish parser would turn an all-digit id into a number.
function parseSearch(searchStr: string) {
  const search = Object.fromEntries(new URLSearchParams(searchStr));
  if (USER_PARAM in search) {
    search.user ??= search[USER_PARAM];
    delete search[USER_PARAM];
  }
  return search;
}

function stringifySearch(search: Record<string, unknown>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search))
    if (value !== undefined && value !== null && value !== "")
      params.set(key === "user" ? USER_PARAM : key, String(value));
  const str = params.toString();
  return str ? `?${str}` : "";
}

export function getRouter() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000 * 5,
        refetchOnWindowFocus: false,
        refetchOnMount: false,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    parseSearch,
    stringifySearch,
    scrollRestoration: true,
    // Load a page's code and data on link hover/touch, so the click is instant.
    // React Query owns data freshness, hence no router-level preload cache.
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
    defaultErrorComponent: ErrorPage,
    defaultPendingComponent: FullPageLoader,
    defaultNotFoundComponent: NotFoundPage,
  });

  setupRouterSsrQueryIntegration({ router, queryClient });

  return router;
}
