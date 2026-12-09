import { getRequestHeaders } from "@tanstack/react-start/server";

import { auth } from ".";

/** Session for the current request (server routes and server functions only). */
export function getServerSession() {
  return auth.api.getSession({ headers: getRequestHeaders() });
}
