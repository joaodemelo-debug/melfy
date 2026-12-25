import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { isJwtIssuedInFutureError } from "./lib/auth-errors";

// After a new publish, an already-open tab may request old file chunks that no
// longer exist. Reload once to fetch the fresh version instead of a blank screen.
if (typeof window !== "undefined") {
  const KEY = "melfy-chunk-reload";
  const reloadOnce = () => {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last > 10000) {
      sessionStorage.setItem(KEY, String(Date.now()));
      window.location.reload();
    }
  };
  window.addEventListener("vite:preloadError", (e) => {
    e.preventDefault();
    reloadOnce();
  });
  window.addEventListener("unhandledrejection", (e) => {
    const msg = String((e.reason as Error)?.message ?? e.reason ?? "");
    if (/dynamically imported module|Importing a module script failed/i.test(msg)) reloadOnce();
  });
}

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: (failureCount, error) => {
          if (isJwtIssuedInFutureError(error)) return failureCount < 4;
          return failureCount < 2;
        },
        retryDelay: (attemptIndex, error) => {
          if (isJwtIssuedInFutureError(error)) {
            return Math.min(1000 * (attemptIndex + 1), 4000);
          }
          return Math.min(1000 * 2 ** attemptIndex, 8000);
        },
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
