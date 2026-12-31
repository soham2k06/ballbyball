/**
 * The API of the iOS and Android apps, under /app/api. It answers exactly like
 * the Fastify backend in the ballbyball-apps repo, so moving the apps there
 * later only means giving them another address. It's kept apart from /api, whose
 * answers are shaped for the website's own pages.
 *
 * The apps send their session as a bearer token. Cookies count for nothing here,
 * except in the browser half of signing in (./sign-in.ts).
 */
import { promisify } from "node:util";
import { gzip } from "node:zlib";

import { Prisma } from "@prisma/client";

import { errorResponse, HttpError } from "@/lib/server/http";

import { accountRoutes } from "./account";
import { matchRoutes } from "./matches";
import { AppRequest, Created, type AppRoute } from "./request";
import { signInRoutes } from "./sign-in";
import { squadRoutes } from "./squad";

const zip = promisify(gzip);
const PREFIX = "/app/api";

const routes = [
  ...signInRoutes,
  ...accountRoutes,
  ...squadRoutes,
  ...matchRoutes,
].map(([method, path, handler]: AppRoute) => ({
  method,
  parts: path.split("/"),
  handler,
}));

/** The first route that fits. Fixed paths are listed before those with `:params`. */
function findRoute(method: string, path: string) {
  const parts = path.split("/");
  for (const route of routes) {
    if (route.method !== method || route.parts.length !== parts.length)
      continue;
    const params: Record<string, string> = {};
    const fits = route.parts.every((part, i) => {
      if (!part.startsWith(":")) return part === parts[i];
      params[part.slice(1)] = parts[i];
      return !!parts[i];
    });
    if (fits) return { handler: route.handler, params };
  }
  return null;
}

export async function handleAppRequest(request: Request): Promise<Response> {
  try {
    const path = new URL(request.url).pathname.slice(PREFIX.length);
    const found = findRoute(request.method, path);
    if (!found) throw new HttpError(404, "Not found");
    const result = await found.handler(new AppRequest(request, found.params));
    return result instanceof Response
      ? result
      : await jsonResponse(request, result);
  } catch (err) {
    // Two transactions met on the same rows: nothing was saved, so trying again is safe.
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2034"
    )
      return Response.json({ error: "Busy, try again" }, { status: 503 });
    return errorResponse(err);
  }
}

/**
 * Strings are JSON already (the engine's answers). Full highlights run to
 * megabytes, and Vercel refuses answers over 4.5 MB, so long ones are zipped here.
 */
async function jsonResponse(request: Request, result: unknown) {
  const { status = 200, body } =
    result instanceof Created
      ? { status: 201, body: result.body }
      : { body: result };
  const text = typeof body === "string" ? body : JSON.stringify(body);
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "private, no-store",
    Vary: "Accept-Encoding",
  });
  if (
    text.length < 2048 ||
    !/\bgzip\b/.test(request.headers.get("accept-encoding") ?? "")
  )
    return new Response(text, { status, headers });
  headers.set("Content-Encoding", "gzip");
  return new Response(new Uint8Array(await zip(text)), { status, headers });
}
