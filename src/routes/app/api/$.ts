import { createFileRoute } from "@tanstack/react-router";

import { handleAppRequest } from "@/lib/server/app-api";

const handler = ({ request }: { request: Request }) =>
  handleAppRequest(request);

/** The iOS and Android apps' API. See lib/server/app-api. */
export const Route = createFileRoute("/app/api/$")({
  server: {
    handlers: { GET: handler, POST: handler, PATCH: handler, DELETE: handler },
  },
});
